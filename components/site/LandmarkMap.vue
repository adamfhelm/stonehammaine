<template>
  <figure class="landmark-map">
    <div
      ref="map"
      class="landmark-map__canvas"
      role="region"
      :aria-label="label"
      aria-describedby="landmark-map-help"
    >
      <p v-if="failed" class="landmark-map__fallback">
        The map couldn't load.
        <a :href="osmLink" target="_blank" rel="noopener">Open the area on OpenStreetMap<span class="visually-hidden"> (opens in a new tab)</span></a>.
      </p>
    </div>
    <!-- Hover preview for a pin (mouse and trackpad only): moved into the map container on mount.
         Keyboard and screen-reader users open the full card from the pin itself, so it's hidden from them. -->
    <div>
    <div ref="previewHost" class="map-preview-host" aria-hidden="true">
      <transition name="map-preview-pop">
        <button
          v-if="preview"
          :key="preview.id"
          type="button"
          tabindex="-1"
          class="map-preview"
          :class="{ 'map-preview--below': preview.below }"
          :style="{ left: preview.x + 'px', top: preview.y + 'px' }"
          @mouseenter="cancelHide"
          @mouseleave="hidePreviewSoon"
          @click="openPreview"
        >
          <img v-if="preview.image" class="map-preview__image" :src="preview.image" alt="" width="64" height="64" decoding="async" />
          <span class="map-preview__text">
            <strong class="map-preview__name">{{ preview.name }}</strong>
            <span class="map-preview__more">Click for details</span>
          </span>
        </button>
      </transition>
    </div>
    </div>
    <!-- The selected place's card (slot) is rendered here by Vue, then moved into the Leaflet popup. -->
    <div hidden>
      <div ref="cardHost" class="landmark-map__card"><slot /></div>
    </div>
    <figcaption id="landmark-map-help" class="landmark-map__help" :class="{ 'visually-hidden': hideHelp }">
      Drag to move around. Zoom with the + and − buttons, a pinch, or a double-click. Click the map first to
      zoom with a scroll wheel. With the keyboard, focus the map, then use the arrow keys and + / −; Tab
      moves between pins and Enter opens one.
    </figcaption>
  </figure>
</template>

<script>
import "leaflet/dist/leaflet.css";

// Interactive topographic map, rendered with Leaflet on the client only (Leaflet needs `window`).
// Tiles: USGS The National Map "USGS Topo" basemap: public domain, no API key, no usage limits
// published. USGS caches tiles to zoom 16; past that Leaflet enlarges the zoom-16 tiles.
//
// Pins: `places` is a list of { id, name, category, coordinates: { lat, lng } }. Choosing a pin
// emits `select` with its id; the parent passes it back as `selectedId` and puts the card for it
// in the default slot, which is shown in a popup above the pin.
import { ICONS } from "./icons";
import categories from "~/content/categories.json";
import stoneham from "~/content/stoneham.json";
import townBoundaries from "~/content/town-boundaries.json";
import { directionsUrl, prefersAppleMaps } from "~/utils/directions";
import { mediaUrl } from "~/utils/content";

const ICON_FOR = Object.fromEntries(categories.map((c) => [c.id, c.icon]));

const TOUR_ZOOM = 11; // wide enough that the lake and a town 30–45 minutes away fit on one screen
// Farther places (Portland, Boston) glide at a wider zoom, so the trip takes the same time and
// loads far fewer map tiles: about 9 for 100 km, 8 for Boston's 220 km.
function tourZoom(from, to) {
  const km = from.distanceTo(to) / 1000;
  if (km > 150) return 8;
  if (km > 90) return 9;
  if (km > 60) return 10;
  return TOUR_ZOOM;
}
const TOUR_MS = 2400; // length of the glide from the lake to the town

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// The start point's label goes above the lake when the town is to the south, below it otherwise.
// After the final zoom-out, separateLabels() flips it if it still overlaps the town's label.
const LABEL_ABOVE = { direction: "top", offset: [0, -10] };
const LABEL_BELOW = { direction: "bottom", offset: [0, 12] };
const awayFrom = (from, to) => (to.lat < from.lat ? LABEL_ABOVE : LABEL_BELOW);

function overlaps(a, b) {
  const r = a.getBoundingClientRect();
  const s = b.getBoundingClientRect();
  return !(r.right < s.left || s.right < r.left || r.bottom < s.top || s.bottom < r.top);
}
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function pinHtml(category, iconName) {
  const icon = ICONS[iconName || ICON_FOR[category]] || ICONS["map-pin"];
  return (
    '<svg class="map-pin__shape" viewBox="0 0 36 46" aria-hidden="true" focusable="false">' +
    '<path d="M18 45s15-15.6 15-27A15 15 0 0 0 3 18c0 11.4 15 27 15 27z"/></svg>' +
    '<svg class="map-pin__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + icon + "</svg>"
  );
}
// A line icon on its own (the village marker and the "Center on Stoneham" button).
function pinIcon(name) {
  return (
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + ICONS[name] + "</svg>"
  );
}
const USGS_TOPO = "https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}";
const ATTRIBUTION =
  'Map: <a href="https://www.usgs.gov/programs/national-geospatial-program/national-map" target="_blank" rel="noopener">USGS The National Map</a>';

export default {
  name: "LandmarkMap",
  props: {
    center: { type: Object, required: true }, // { lat, lng }
    zoom: { type: Number, default: 12 },
    label: { type: String, default: "Map of the Stoneham, Maine area" },
    places: { type: Array, default: () => [] },
    selectedId: { type: String, default: null },
    hideHelp: { type: Boolean, default: false }, // the parent shows the help text itself
    // Linked lists (PlacesExplorer): the pin to highlight while its card is pointed at, whether the
    // chosen place gets the card on the map or is shown elsewhere (the swipe cards on phones), and
    // how much of the map's bottom edge those cards cover.
    highlightId: { type: String, default: null },
    noPopup: { type: Boolean, default: false },
    // Outline a nearby town (content/town-boundaries.json) while a town tour shows it: the Explore
    // map, whose towns are a day trip away. Only Stoneham is outlined the rest of the time.
    townOutlines: { type: Boolean, default: false },
    padBottom: { type: Number, default: 0 },
  },
  data() {
    return { failed: false, preview: null };
  },
  created() {
    // Not reactive: animation bookkeeping only.
    this.tourToken = 0;
    this.tourAnimating = false;
    // { from, to, line, townPin } once a town tour has drawn its route; cleared when it rolls back.
    this.tourShown = null;
  },
  computed: {
    osmLink() {
      const { lat, lng } = this.center;
      return `https://www.openstreetmap.org/#map=${this.zoom}/${lat}/${lng}`;
    },
  },
  watch: {
    places() {
      this.drawPins();
    },
    highlightId() {
      this.paintPins();
    },
    noPopup() {
      this.showSelected();
    },
    selectedId(id, old) {
      this.hidePreview();
      this.showSelected();
      // Closing a town's card (×, Esc, or a click on the map) rolls the map back to the lake.
      if (!id && old && old.startsWith("town:")) this.rollBack();
    },
  },
  async mounted() {
    let L;
    try {
      L = (await import("leaflet")).default;
    } catch (e) {
      this.failed = true;
      return;
    }
    if (this._isDestroyed) return;
    this.L = L;
    const map = L.map(this.$refs.map, {
      center: [this.center.lat, this.center.lng],
      zoom: this.zoom,
      minZoom: 8,
      maxZoom: 17,
      // The page should scroll normally when a wheel passes over the map; wheel zoom turns on
      // after the visitor clicks or focuses the map, and off again when the pointer leaves.
      scrollWheelZoom: false,
      zoomSnap: 0.5,
    });
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
    L.tileLayer(USGS_TOPO, { maxNativeZoom: 16, maxZoom: 17, attribution: ATTRIBUTION }).addTo(map);
    this.drawStoneham(map);

    const container = map.getContainer();
    const wheelOn = () => map.scrollWheelZoom.enable();
    map.on("click", wheelOn);
    container.addEventListener("focus", wheelOn);
    container.addEventListener("mouseleave", () => map.scrollWheelZoom.disable());
    // Esc closes the card from anywhere in the map (a focused pin, or a link in the card) and puts
    // focus back on the pin. Leaflet's own Esc handling only works while the map itself has focus.
    container.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !this.selectedId && this.tourShown) {
        e.preventDefault();
        this.rollBack();
        return;
      }
      if (e.key !== "Escape" || !this.selectedId) return;
      const marker = this.markers.get(this.selectedId);
      e.preventDefault();
      e.stopPropagation();
      this.$emit("select", null);
      if (marker && marker.getElement()) marker.getElement().focus();
    });

    // Esc also closes the card when focus has dropped back to the page (e.g. after a pin was clicked
    // and the pins were redrawn). The photo viewer handles its own Esc and stops it first.
    this.onDocKeydown = (e) => {
      if (e.key !== "Escape" || !this.selectedId || e.defaultPrevented) return;
      if (document.activeElement && document.activeElement !== document.body) return;
      e.preventDefault();
      const marker = this.markers.get(this.selectedId);
      this.$emit("select", null);
      if (marker && marker.getElement()) marker.getElement().focus({ preventScroll: true });
    };
    document.addEventListener("keydown", this.onDocKeydown);

    this.map = map;
    this.pinLayer = L.layerGroup().addTo(map);
    this.markers = new Map();
    this.popup = L.popup({
      className: "map-card-popup",
      maxWidth: 300,
      minWidth: 240,
      offset: [0, -40],
      autoPan: false, // fitSelected() pans so both the card and its pin are in view
      // Leaflet would close the card on any click in the map, a click on a pin included. That
      // close and the pin's own "select" then cancel out, leaving the card shut while the pin still
      // counts as chosen, so the next click on it did nothing. Clicks on the map itself (not a pin
      // or a card) close it below instead.
      closeOnClick: false,
    });
    // Closing the popup (×, Esc, clicking the map) clears the selection in the parent.
    map.on("popupclose", (e) => {
      if (e.popup === this.popup && this.selectedId) this.$emit("select", null);
    });
    this.tourLayer = L.layerGroup().addTo(map);
    // Pins that would overlap at the new zoom are grouped again.
    map.on("zoomend", () => this.cluster());
    // The nearby towns' names only show from about zoom 9.5 in (see .map-zoom-ok).
    const zoomOk = () => {
      map.getContainer().classList.toggle("map-zoom-ok", map.getZoom() >= 9.5);
      // Zoomed out, the village marker would sit on Stoneham's name: lift the name clear of it.
      map.getContainer().classList.toggle("map-zoom-far", map.getZoom() < 11.5);
      map.getContainer().classList.toggle("map-zoom-region", map.getZoom() < 9.5);
      // Zoomed out (a trip to Portland or Boston), the town is only a few pixels across: draw it
      // bolder and more filled in so Stoneham still reads as a place where the route begins.
      if (this.townOutline) {
        const z = map.getZoom();
        this.townOutline.setStyle(
          z < 9.5
            ? { weight: 3, opacity: 1, dashArray: null, fillOpacity: 0.45 }
            : z < 11.5
              ? { weight: 3, opacity: 0.9, dashArray: "6 4", fillOpacity: 0.16 }
              : { weight: 2.5, opacity: 0.75, dashArray: "8 6", fillOpacity: 0.07 }
        );
      }
    };
    map.on("zoomend", zoomOk);
    zoomOk();
    // Which places are in view after every move or zoom, for lists that follow the map.
    map.on("moveend", () => this.reportView());
    // The hover preview: only where there's a real pointer that can hover (not touch screens, where
    // a tap already opens the card). It goes away whenever the map moves or the selection changes.
    this.canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    container.appendChild(this.$refs.previewHost);
    // Its clicks (and drags) belong to it, not to the map underneath, which would close the card.
    L.DomEvent.disableClickPropagation(this.$refs.previewHost);
    L.DomEvent.disableScrollPropagation(this.$refs.previewHost);
    map.on("movestart zoomstart click", () => this.hidePreview());
    // A click on the map itself (not a pin, label or card) closes the open card; with none open,
    // after a town tour, it rolls back to the lake.
    map.on("click", () => {
      if (this.selectedId) this.$emit("select", null);
      else if (this.tourShown) this.rollBack();
    });
    // Dragging the map by hand stops a running town animation.
    map.on("dragstart", () => {
      if (this.tourAnimating) this.tourToken++;
    });
    this.drawPins();
  },
  beforeDestroy() {
    clearTimeout(this.previewTimer);
    document.removeEventListener("keydown", this.onDocKeydown);
    if (this.map) this.map.remove();
  },
  methods: {
    // A pin (or town label) was chosen. Choosing the pin that's already selected makes sure its card
    // is showing, rather than asking the parent for a selection it already has (which changes nothing).
    choose(id) {
      if (id === this.selectedId) this.showSelected();
      else this.$emit("select", id);
    },
    // ---- Stoneham, the reference point on every map ----
    // The town's outline (lightly shaded, with its name), a marker at the village on Route 5, and a
    // control that brings the whole town back into view. None of them are places to choose: clicks on
    // the outline go through to the map.
    drawStoneham(map) {
      const L = this.L;
      const pane = map.createPane("stoneham");
      pane.style.zIndex = 350; // above the map tiles, below routes (400) and pins (600)
      pane.style.pointerEvents = "none";
      this.townOutline = L.polygon(stoneham.boundary, {
        pane: "stoneham",
        interactive: false,
        color: "#294634",
        weight: 2.5,
        opacity: 0.75,
        dashArray: "8 6",
        fillColor: "#294634",
        fillOpacity: 0.07,
      }).addTo(map);
      L.marker([stoneham.labelAt.lat, stoneham.labelAt.lng], {
        pane: "stoneham",
        interactive: false,
        keyboard: false,
        icon: L.divIcon({ className: "map-town-name", html: "<span>Stoneham</span>", iconSize: [160, 24], iconAnchor: [80, 12] }),
      }).addTo(map);
      const village = L.marker([stoneham.center.lat, stoneham.center.lng], {
        keyboard: true,
        zIndexOffset: -500, // place pins stay on top of it
        icon: L.divIcon({ className: "map-village", html: `<span class="map-village__dot">${pinIcon("home")}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] }),
      });
      village.bindTooltip(stoneham.center.label, { direction: "top", offset: [0, -14] });
      // Choosing it opens a small card for the Town Office, with its page on the town's website.
      const c = stoneham.center;
      const card = L.DomUtil.create("div", "map-village-card");
      card.innerHTML =
        `<p class="map-village-card__kind">Town center</p>` +
        `<h3 class="map-village-card__name"></h3>` +
        `<p class="map-village-card__address"></p>` +
        `<p class="map-village-card__links">` +
        `<a class="map-village-card__site" target="_blank" rel="noopener"></a>` +
        `<a class="map-village-card__dir" target="_blank" rel="noopener">Get directions<span class="visually-hidden"> to the Stoneham Town Office (opens in a new tab)</span></a></p>`;
      card.querySelector(".map-village-card__name").textContent = c.name;
      card.querySelector(".map-village-card__address").textContent = c.address;
      const site = card.querySelector(".map-village-card__site");
      site.href = c.website;
      site.innerHTML = `${pinIcon("globe")}<span></span><span class="visually-hidden"> (opens in a new tab)</span>`;
      site.querySelector("span").textContent = c.websiteLabel;
      const dir = card.querySelector(".map-village-card__dir");
      dir.href = directionsUrl({ name: c.name, address: "22 Butters Hill Rd, Stoneham, ME 04231", coordinates: c }, prefersAppleMaps());
      dir.insertAdjacentHTML("afterbegin", pinIcon("navigation"));
      village.bindPopup(card, { className: "map-village-popup", offset: [0, -10], maxWidth: 260, minWidth: 220 });
      village.on("popupopen", () => village.closeTooltip());
      village.on("add", () => {
        const el = village.getElement();
        el.setAttribute("role", "button");
        el.setAttribute("aria-label", `${c.label}: show the Town Office`);
      });
      village.addTo(map);

      const control = L.control({ position: "topleft" });
      control.onAdd = () => {
        const bar = L.DomUtil.create("div", "leaflet-bar map-home-control");
        const button = L.DomUtil.create("button", "", bar);
        button.type = "button";
        button.title = "Center on Stoneham";
        button.setAttribute("aria-label", "Center the map on Stoneham");
        button.innerHTML = pinIcon("home");
        L.DomEvent.disableClickPropagation(bar);
        L.DomEvent.on(button, "click", () => this.centerOnStoneham());
        return bar;
      };
      control.addTo(map);
    },
    // A day-trip town's outline, fainter than Stoneham's, for the town a tour has just reached (the
    // tour's pin names the town). Null when there's no outline for it.
    neighborOutline(id) {
      const town = this.townOutlines && townBoundaries.towns[id];
      if (!town) return null;
      return this.L.polygon(town.boundary, {
        pane: "stoneham",
        interactive: false,
        color: "#5f6b57",
        weight: 2.25,
        opacity: 0.85,
        dashArray: "6 6",
        fillColor: "#5f6b57",
        fillOpacity: 0.05,
      });
    },
    touring(on) {
      if (this.map) this.map.getContainer().classList.toggle("is-touring", on);
    },
    // The whole town in view (keeping clear of cards along the bottom).
    centerOnStoneham() {
      if (!this.map || !this.townOutline) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.map.flyToBounds(this.townOutline.getBounds(), {
        paddingTopLeft: [30, 30],
        paddingBottomRight: [30, 30 + this.padBottom],
        duration: reduce ? 0 : 0.6,
        animate: !reduce,
      });
    },
    // Fitting the map to its pins always keeps the village in the frame, so every view shows where the
    // places are in relation to Stoneham.
    boundsWithStoneham(latLngs) {
      return this.L.latLngBounds([...latLngs, [stoneham.center.lat, stoneham.center.lng]]);
    },
    // ---- hover preview ----
    showPreview(place, marker) {
      if (!this.canHover || place.id === this.selectedId) return;
      clearTimeout(this.previewTimer);
      const size = this.map.getSize();
      const pt = this.map.latLngToContainerPoint(marker.getLatLng());
      const W = 236; // preview width (CSS), for keeping it inside the map
      const H = 92; // its height, about
      const below = pt.y - 52 - H < 8; // no room above the pin: show it underneath
      const photo = (place.photos && place.photos[0] && place.photos[0].src) || place.photo;
      this.preview = {
        id: place.id,
        name: place.name,
        image: photo ? mediaUrl(photo) : null,
        x: Math.min(Math.max(pt.x, W / 2 + 8), size.x - W / 2 - 8),
        y: below ? pt.y + 6 : pt.y - 50,
        below,
      };
    },
    // A short grace period, so the pointer can travel from the pin onto the preview.
    hidePreviewSoon() {
      clearTimeout(this.previewTimer);
      this.previewTimer = setTimeout(() => (this.preview = null), 180);
    },
    cancelHide() {
      clearTimeout(this.previewTimer);
    },
    hidePreview() {
      clearTimeout(this.previewTimer);
      this.preview = null;
    },
    openPreview() {
      const id = this.preview && this.preview.id;
      this.hidePreview();
      if (id) this.choose(id);
    },
    drawPins() {
      if (!this.pinLayer) return;
      this.hidePreview();
      const L = this.L;
      this.map.closePopup(this.popup);
      this.pinLayer.clearLayers();
      this.markers.clear();
      this.placeMarkers = [];
      for (const place of this.places) {
        const { lat, lng } = place.coordinates || {};
        if (typeof lat !== "number" || typeof lng !== "number") continue;
        const marker = L.marker([lat, lng], {
          icon: L.divIcon({ className: "map-pin", html: pinHtml(place.category, place.icon), iconSize: [36, 46], iconAnchor: [18, 45] }),
          keyboard: true,
          riseOnHover: true,
        });
        marker.on("click", () => this.choose(place.id));
        marker.on("mouseover", () => {
          this.showPreview(place, marker);
          this.$emit("hover", place.id);
        });
        marker.on("mouseout", () => {
          this.hidePreviewSoon();
          this.$emit("hover", null);
        });
        marker.on("add", () => {
          const el = marker.getElement();
          el.setAttribute("role", "button");
          el.setAttribute("aria-label", `${place.name}: show details`);
          // Leaflet only opens bound popups on Enter; these pins open the slot card instead.
          el.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              this.choose(place.id);
            }
          });
        });
        this.markers.set(place.id, marker);
        this.placeMarkers.push({ id: place.id, name: place.name, marker, standalone: Boolean(place.standalone) });
      }
      this.cluster();
      // A hidden map (the list view on phones) has no size to fit to: fitAll() runs once it shows.
      if (!this.map.getSize().x) {
        this.map.setView([this.center.lat, this.center.lng], this.zoom, { animate: false });
      } else if (this.markers.size) {
        const bounds = this.boundsWithStoneham([...this.markers.values()].map((m) => m.getLatLng()));
        this.map.flyToBounds(bounds, { padding: [70, 70], maxZoom: 13, duration: 0.6 });
      } else if (this.townOutline) {
        // No pins: show the whole town (straight away the first time, then with a short glide).
        const town = this.townOutline.getBounds();
        if (this.drawnOnce) this.map.flyToBounds(town, { padding: [40, 40], duration: 0.6 });
        else this.map.fitBounds(town, { padding: [40, 40], animate: false });
      } else {
        this.map.flyTo([this.center.lat, this.center.lng], this.zoom, { duration: 0.6 });
      }
      this.drawnOnce = true;
      this.showSelected();
    },
    // Pins closer than a pin's width on screen would sit on top of each other, and a tap would
    // pick whichever is on top. Draw each such group as one numbered pin instead; choosing it zooms
    // in until the pins separate. The selected place always keeps its own pin.
    cluster() {
      if (!this.pinLayer || !this.placeMarkers) return;
      const L = this.L;
      const map = this.map;
      this.pinLayer.clearLayers();
      const NEAR = 30;
      const groups = [];
      this.clusterPins = [];
      for (const item of this.placeMarkers) {
        const point = map.latLngToLayerPoint(item.marker.getLatLng());
        // The selected pin, and a pin marked standalone (map-places.json: a home base like
        // Meadowbrook), always keep their own pin instead of joining a numbered group.
        const own = item.id === this.selectedId || item.standalone;
        const group = !own && groups.find((g) => !g.selected && g.point.distanceTo(point) < NEAR);
        if (group) group.items.push(item);
        else groups.push({ point, items: [item], selected: own });
      }
      for (const group of groups) {
        if (group.items.length === 1 || map.getZoom() >= map.getMaxZoom()) {
          for (const { marker } of group.items) marker.addTo(this.pinLayer);
          continue;
        }
        const bounds = L.latLngBounds(group.items.map(({ marker }) => marker.getLatLng()));
        const names = group.items.map((i) => i.name).join(", ");
        const pin = L.marker(bounds.getCenter(), {
          icon: L.divIcon({ className: "map-cluster", html: `<span>${group.items.length}</span>`, iconSize: [40, 40], iconAnchor: [20, 20] }),
          keyboard: true,
          riseOnHover: true,
        });
        const open = () => map.flyToBounds(bounds, { padding: [90, 90], maxZoom: Math.min(map.getZoom() + 3, map.getMaxZoom()), duration: 0.5 });
        pin.on("click", open);
        pin.on("add", () => {
          const el = pin.getElement();
          el.setAttribute("role", "button");
          el.setAttribute("aria-label", `${group.items.length} places close together (${names}): zoom in to choose one`);
          el.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              open();
            }
          });
        });
        pin.addTo(this.pinLayer);
        this.clusterPins.push({ ids: group.items.map((i) => i.id), pin });
      }
      this.paintPins();
    },
    // Pins are drawn afresh on every cluster(), so their states go back on each time: the chosen
    // pin, and the highlighted one (or the numbered pin holding it).
    paintPins() {
      if (!this.markers) return;
      for (const [id, m] of this.markers) {
        const el = m.getElement();
        if (!el) continue;
        el.classList.toggle("map-pin--active", id === this.selectedId);
        el.classList.toggle("map-pin--hot", id === this.highlightId);
        m.setZIndexOffset(id === this.highlightId || id === this.selectedId ? 1000 : 0);
      }
      for (const { ids, pin } of this.clusterPins || []) {
        const el = pin.getElement();
        if (el) el.classList.toggle("map-cluster--hot", ids.includes(this.highlightId));
      }
    },
    showSelected() {
      if (!this.map) return;
      // cluster() draws the pins afresh, which takes away the pin that had focus (a clicked or
      // keyboard-chosen one); put focus back on the chosen pin so Esc and Tab carry on from there.
      const container = this.map.getContainer();
      const active = document.activeElement;
      const hadFocus = container.contains(active);
      const focusedId = [...this.markers].find(([, m]) => m.getElement() === active);
      this.cluster();
      if (hadFocus && !container.contains(document.activeElement)) {
        const id = (focusedId && focusedId[0]) || this.selectedId;
        const marker = id && this.markers.get(id);
        const el = marker && marker.getElement();
        (el || container).focus({ preventScroll: true });
      }
      for (const [id, m] of this.markers) {
        const el = m.getElement();
        if (el) el.classList.toggle("map-pin--active", id === this.selectedId);
        // A town pin's label would sit behind its open card, so hide it while the card is open.
        if (id.startsWith("town:") && m.getTooltip()) {
          if (id === this.selectedId) m.closeTooltip();
          else m.openTooltip();
        }
      }
      const marker = this.selectedId && this.markers.get(this.selectedId);
      if (!marker) {
        this.map.closePopup(this.popup);
        return;
      }
      // The place's card is shown outside the map: just bring its pin into the open part of the map.
      if (this.noPopup) {
        this.map.closePopup(this.popup);
        this.map.panInside(marker.getLatLng(), { paddingTopLeft: [40, 60], paddingBottomRight: [40, 40 + this.padBottom] });
        return;
      }
      // Wait for Vue to render the new card into the slot before showing it.
      this.$nextTick(() => {
        this.popup.setLatLng(marker.getLatLng()).setContent(this.$refs.cardHost);
        if (!this.map.hasLayer(this.popup)) this.popup.openOn(this.map);
        else this.popup.update();
        this.fitSelected();
      });
    },
    // Pan the map just enough that the open card and the pin under it are both fully visible.
    fitSelected() {
      const marker = this.selectedId && this.markers.get(this.selectedId);
      const card = this.popup.getElement();
      if (!marker || !card || !this.map.hasLayer(this.popup)) return;
      const margin = 12;
      const size = this.map.getSize();
      const tip = this.map.latLngToContainerPoint(marker.getLatLng());
      // Measure where the card actually sits relative to the pin tip (popup offset, tip arrow, etc.).
      const box = this.map.getContainer().getBoundingClientRect();
      const cardBox = card.getBoundingClientRect();
      const above = box.top + tip.y - cardBox.top;
      const halfWidth = cardBox.width / 2;
      const clamp = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(Math.max(v, lo), hi));
      const x = clamp(tip.x, halfWidth + margin, size.x - halfWidth - margin);
      const y = clamp(tip.y, above + margin, size.y - margin);
      if (Math.abs(x - tip.x) > 1 || Math.abs(y - tip.y) > 1) this.map.panBy([tip.x - x, tip.y - y]);
    },
    // Glide from the start point (Keewaydin Lake) to a town, drawing a dashed line behind, then drop
    // a labelled pin on the town. A newer call, a category change or a drag cancels a running one.
    async tour(start, town) {
      if (!this.map) return;
      const L = this.L;
      const map = this.map;
      const token = ++this.tourToken;
      const alive = () => token === this.tourToken && !this._isDestroyed;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const from = L.latLng(start.coordinates.lat, start.coordinates.lng);
      const to = L.latLng(town.coordinates.lat, town.coordinates.lng);
      const zoom = tourZoom(from, to);

      this.tourShown = null;
      this.map.closePopup(this.popup);
      this.forgetTownPins();
      this.tourLayer.clearLayers();
      this.touring(true);
      map.stop();
      const startPin = L.marker(from, {
        icon: L.divIcon({ className: "map-home", html: "<span></span>", iconSize: [18, 18], iconAnchor: [9, 9] }),
        interactive: false,
        keyboard: false,
      })
        // On a regional view (Portland, Boston) the lake means little: name the town instead.
        .bindTooltip(zoom < 10 ? "Stoneham, ME" : start.name, { permanent: true, ...awayFrom(from, to), className: "map-label" })
        .addTo(this.tourLayer);
      const line = L.polyline([from, from], { className: "map-route", interactive: false }).addTo(this.tourLayer);

      if (reduce) {
        line.setLatLngs([from, to]);
        map.fitBounds(L.latLngBounds([from, to]), { paddingTopLeft: [115, 100], paddingBottomRight: [115, 40], animate: false });
      } else {
        map.flyTo(from, zoom, { duration: 0.8 });
        await new Promise((resolve) => map.once("moveend", resolve));
        if (!alive()) return;
        await sleep(200);
        this.tourAnimating = true;
        const begin = performance.now();
        await new Promise((resolve) => {
          const step = (now) => {
            if (!alive()) return resolve();
            const t = Math.min((now - begin) / TOUR_MS, 1);
            const k = easeInOut(t);
            const here = L.latLng(from.lat + (to.lat - from.lat) * k, from.lng + (to.lng - from.lng) * k);
            line.setLatLngs([from, here]);
            map.setView(here, zoom, { animate: false });
            if (t < 1) requestAnimationFrame(step);
            else resolve();
          };
          requestAnimationFrame(step);
        });
        this.tourAnimating = false;
        if (!alive()) return;
      }

      // Towns with a guide get a clickable pin that opens their card (id "town:<id>").
      const clickable = Boolean(town.guide);
      const pinId = `town:${town.id}`;
      const pin = L.marker(to, {
        icon: L.divIcon({
          className: `map-pin map-pin--town${clickable ? "" : " map-pin--static"}`,
          html: pinHtml(null, "home"),
          iconSize: [36, 46],
          iconAnchor: [18, 45],
        }),
        keyboard: clickable,
        interactive: clickable,
      });
      if (clickable) {
        pin.on("click", () => this.choose(pinId));
        pin.on("add", () => {
          const el = pin.getElement();
          el.setAttribute("role", "button");
          el.setAttribute("aria-label", `${town.name}: show details`);
          el.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              this.choose(pinId);
            }
          });
        });
        this.markers.set(pinId, pin);
      }
      pin.addTo(this.tourLayer);
      pin
        .bindTooltip(`<strong>${town.name}</strong><br>${town.drive} from Stoneham${clickable ? '<span class="map-label__more">Tap the pin for more</span>' : ""}`, {
          permanent: true,
          direction: "top",
          offset: [0, -48],
          className: "map-label map-label--town",
        })
        .openTooltip();
      // A click on the label opens the card like the pin does, rather than counting as a map click.
      const label = clickable && pin.getTooltip().getElement();
      if (label) {
        label.classList.add("map-label--clickable");
        L.DomEvent.on(label, "click", (e) => {
          L.DomEvent.stop(e);
          this.choose(pinId);
        });
      }
      const outline = this.neighborOutline(town.id);
      if (outline) outline.addTo(this.tourLayer);
      this.tourShown = { from, to, line, townPin: pin, outline };

      // Finally pull back so the lake and the town are both in view, with room for their labels.
      if (!reduce) {
        await sleep(600);
        if (!alive()) return;
        map.flyToBounds(L.latLngBounds([from, to]), {
          paddingTopLeft: [115, 100],
          paddingBottomRight: [115, 40],
          maxZoom: zoom,
          duration: 1.1,
        });
        await new Promise((resolve) => map.once("moveend", resolve));
        if (!alive()) return;
      }
      this.separateLabels(startPin.getTooltip(), pin.getTooltip());
    },
    // If the lake's label overlaps the town's, move the lake's label to the other side of its dot.
    separateLabels(startTip, townTip) {
      const a = startTip.getElement();
      const b = townTip.getElement();
      if (!a || !b || !overlaps(a, b)) return;
      const other = startTip.options.direction === "top" ? LABEL_BELOW : LABEL_ABOVE;
      Object.assign(startTip.options, other);
      startTip.update();
    },
    // Reverse of tour(): the route shrinks back from the town to the lake, then the map returns
    // to its starting view. Safe to call twice (a map click can also close the card).
    async rollBack() {
      const shown = this.tourShown;
      if (!shown || !this.map) return;
      this.tourShown = null;
      const L = this.L;
      const map = this.map;
      const token = ++this.tourToken;
      const alive = () => token === this.tourToken && !this._isDestroyed;
      const { from, to, line, townPin, outline } = shown;
      const home = () => {
        this.tourLayer.clearLayers();
        this.touring(false);
        this.$emit("tourend");
      };
      this.map.closePopup(this.popup);
      this.forgetTownPins();
      this.tourLayer.removeLayer(townPin);
      if (outline) this.tourLayer.removeLayer(outline);
      map.stop();
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        home();
        map.setView([this.center.lat, this.center.lng], this.zoom, { animate: false });
        return;
      }
      map.flyTo(to, tourZoom(from, to), { duration: 0.6 });
      await Promise.race([new Promise((resolve) => map.once("moveend", resolve)), sleep(900)]);
      if (!alive()) return;
      this.tourAnimating = true;
      const begin = performance.now();
      const ms = TOUR_MS * 0.75;
      await new Promise((resolve) => {
        const step = (now) => {
          if (!alive()) return resolve();
          const t = Math.min((now - begin) / ms, 1);
          const k = easeInOut(t);
          const here = L.latLng(to.lat + (from.lat - to.lat) * k, to.lng + (from.lng - to.lng) * k);
          line.setLatLngs([from, here]);
          map.setView(here, tourZoom(from, to), { animate: false });
          if (t < 1) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      });
      this.tourAnimating = false;
      if (!alive()) return;
      home();
      map.flyTo([this.center.lat, this.center.lng], this.zoom, { duration: 0.9 });
    },
    clearTour() {
      this.tourToken++;
      this.tourAnimating = false;
      this.tourShown = null;
      this.forgetTownPins();
      if (this.tourLayer) this.tourLayer.clearLayers();
      this.touring(false);
    },
    forgetTownPins() {
      if (!this.markers) return;
      for (const id of [...this.markers.keys()]) if (id.startsWith("town:")) this.markers.delete(id);
    },
    // The places whose pins are in the open part of the map (not under cards along the bottom).
    // A hidden map has no size, so it reports nothing rather than "no places".
    reportView() {
      if (!this.map || !this.placeMarkers) return;
      const size = this.map.getSize();
      if (!size.x || !size.y) return;
      const bounds = this.L.latLngBounds(
        this.map.containerPointToLatLng([0, Math.max(0, size.y - this.padBottom)]),
        this.map.containerPointToLatLng([size.x, 0])
      );
      this.$emit("inview", this.placeMarkers.filter(({ marker }) => bounds.contains(marker.getLatLng())).map(({ id }) => id));
    },
    // The map was hidden or changed size (switching views): measure it again.
    resize() {
      if (this.map) this.map.invalidateSize({ animate: false });
    },
    // Fit every pin in view, clear of the cards along the bottom.
    fitAll() {
      if (!this.map || !this.markers || !this.markers.size) return;
      const bounds = this.boundsWithStoneham([...this.markers.values()].map((m) => m.getLatLng()));
      this.map.fitBounds(bounds, { paddingTopLeft: [50, 60], paddingBottomRight: [50, 50 + this.padBottom], maxZoom: 13, animate: false });
    },
    // Re-measure the popup after its card's image loads, so it pans fully into view.
    refresh() {
      if (this.popup && this.map && this.map.hasLayer(this.popup)) {
        this.popup.update();
        this.fitSelected();
      }
    },
  },
};
</script>

<style>
.landmark-map {
  margin: 0;
}
.landmark-map--fill,
.landmark-map--fill .landmark-map__canvas {
  height: 100%;
}
.landmark-map__canvas {
  position: relative;
  /* Keep Leaflet's internal z-indexes (up to 1000) below the sticky site header. */
  z-index: 0;
  height: clamp(440px, 68vh, 640px);
  overflow: hidden;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
  background: var(--sage-tint);
  font-family: var(--font-sans);
}
.landmark-map__canvas:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 3px;
}
.landmark-map__canvas .leaflet-control-zoom a {
  width: 36px;
  height: 36px;
  line-height: 36px;
  color: var(--ink);
}
.landmark-map__canvas .leaflet-control-attribution {
  font-size: 12px;
}
.landmark-map__canvas .leaflet-control-attribution a {
  color: var(--green);
}
.map-pin {
  color: #fff;
  cursor: pointer;
}
/* Several places close together: one round pin with a count. */
/* ---- Stoneham: town outline label, village marker, "Center on Stoneham" ---- */
.map-town-name {
  display: grid;
  place-items: center;
  pointer-events: none;
}
.map-town-name span {
  color: var(--green-deep);
  font: 600 19px/1 var(--font-display, Georgia, serif);
  letter-spacing: 0.32em;
  text-transform: uppercase;
  white-space: nowrap;
  text-shadow: 0 0 3px #fff, 0 0 8px #fff, 0 0 14px rgba(255, 255, 255, 0.9);
}
/* Zoomed out to the region, the shaded outline and the route's label name the town instead. */
.map-zoom-region .map-town-name,
.map-zoom-region .map-village {
  display: none;
}
.map-zoom-far .map-town-name span {
  display: inline-block;
  transform: translateY(-20px);
}
.map-village {
  display: grid;
  place-items: center;
}
.map-village__dot {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 2px solid var(--brass);
  border-radius: 50%;
  background: #fff;
  color: var(--green-deep);
  box-shadow: 0 0 0 4px rgba(31, 56, 36, 0.18), 0 2px 6px rgba(0, 0, 0, 0.3);
}
.map-village__dot svg {
  width: 16px;
  height: 16px;
}
.map-village {
  cursor: pointer;
}
.map-village:focus-visible {
  outline: none;
}
.map-village:focus-visible .map-village__dot {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
.map-village-popup .leaflet-popup-content {
  margin: 14px 16px;
}
.map-village-card__kind {
  margin: 0 0 2px;
  color: var(--green);
  font: 700 11px/1.2 var(--font-sans);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.map-village-card__name {
  margin: 0 0 4px;
  font: var(--type-small-title);
}
.map-village-card__address {
  margin: 0 0 10px;
  color: var(--ink-soft);
  font: 400 14px/1.4 var(--font-sans);
}
.map-village-card__links {
  display: grid;
  gap: 6px;
  margin: 0;
}
.map-village-card__links a {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--green);
  font: 600 14px/1.3 var(--font-sans);
}
.map-village-card__links svg {
  flex: none;
  width: 16px;
  height: 16px;
}
.map-home-control button {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: #fff;
  color: var(--green-deep);
  cursor: pointer;
}
.map-home-control button:hover {
  background: var(--sand);
}
.map-home-control button:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
.map-cluster {
  display: grid;
  place-items: center;
  border: 3px solid #fff;
  border-radius: 50%;
  background: var(--forest);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
  color: #fff;
  font: 700 16px/1 var(--font-sans);
  cursor: pointer;
}
.map-cluster:hover {
  background: var(--green-deep);
  border-color: var(--brass);
}
.map-cluster--hot {
  background: var(--green-deep);
  border-color: var(--brass);
  /* A ring, not a transform: Leaflet positions the pin with transform. */
  box-shadow: 0 0 0 4px rgba(224, 165, 38, 0.45), 0 2px 8px rgba(0, 0, 0, 0.35);
}
.map-cluster:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
/* Hover: the pin lifts with a little spring. */
.map-pin__shape,
.map-pin__icon {
  transition: transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.map-pin:hover .map-pin__shape,
.map-pin--hot .map-pin__shape {
  transform: translateY(-6px) scale(1.12);
}
.map-pin--hot .map-pin__shape {
  fill: var(--green-deep);
  stroke: var(--brass);
  stroke-width: 3;
}
.map-pin:hover .map-pin__icon,
.map-pin--hot .map-pin__icon {
  transform: translateY(-6px) scale(1.12);
}
.map-pin__shape {
  transform-origin: 18px 46px;
  position: absolute;
  inset: 0;
  width: 36px;
  height: 46px;
  fill: var(--green);
  stroke: #fff;
  stroke-width: 2;
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.35));
}
.map-pin__icon {
  transform-origin: 10px 38px; /* the pin's tip, measured from the icon's own box */
  position: absolute;
  top: 8px;
  left: 8px;
  width: 20px;
  height: 20px;
}
.map-pin:hover .map-pin__shape,
.map-pin--active .map-pin__shape {
  fill: var(--green-deep);
  stroke: var(--brass);
  stroke-width: 3;
}
.map-pin:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
  border-radius: 50%;
}
.map-pin--town .map-pin__shape {
  fill: var(--brass);
}
.map-pin--town {
  animation: map-pin-drop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes map-pin-drop {
  from {
    opacity: 0;
    translate: 0 -24px;
  }
}
.map-home span {
  display: block;
  width: 18px;
  height: 18px;
  border: 3px solid #fff;
  border-radius: 50%;
  background: var(--green);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
}
.map-route {
  stroke: var(--green-deep);
  stroke-width: 3;
  stroke-dasharray: 2 9;
  stroke-linecap: round;
  fill: none;
}
.leaflet-tooltip.map-label {
  padding: 4px 10px;
  border: 0;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
  color: var(--ink);
  font: 600 13px/1.35 var(--font-sans);
  text-align: center;
}
.leaflet-tooltip.map-label--town {
  font-weight: 400;
}
.leaflet-tooltip.map-label .map-label__more {
  display: block;
  margin-top: 2px;
  color: var(--green);
  font: 600 12px/1.3 var(--font-sans);
}
.leaflet-tooltip.map-label--clickable {
  pointer-events: auto;
  cursor: pointer;
}
.map-pin--static {
  cursor: default;
}
.leaflet-tooltip.map-label--town strong {
  font: var(--type-small-title);
}
@media (prefers-reduced-motion: reduce) {
  .map-pin--town {
    animation: none;
  }
  .map-pin__shape,
  .map-pin__icon,
  .map-preview-pop-enter-active,
  .map-preview-pop-leave-active {
    transition: none;
  }
}
/* ---- hover preview ---- */
.map-preview-host {
  position: absolute;
  inset: 0;
  z-index: 650; /* above the pins (600), below the open card (700) */
  pointer-events: none;
}
.map-preview {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 236px;
  padding: 8px 12px 8px 8px;
  border: 0;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 10px 28px rgba(20, 28, 22, 0.28);
  color: var(--ink);
  text-align: left;
  pointer-events: auto;
  cursor: pointer;
  transform: translate(-50%, -100%);
}
.map-preview--below {
  transform: translate(-50%, 0);
}
/* A small pointer toward the pin. */
.map-preview::after {
  content: "";
  position: absolute;
  left: 50%;
  bottom: -6px;
  width: 12px;
  height: 12px;
  background: #fff;
  transform: translateX(-50%) rotate(45deg);
}
.map-preview--below::after {
  top: -6px;
  bottom: auto;
}
.map-preview:hover {
  box-shadow: 0 12px 32px rgba(20, 28, 22, 0.34);
}
.map-preview:hover .map-preview__more {
  text-decoration: underline;
}
.map-preview__image {
  flex: none;
  width: 64px;
  height: 64px;
  border-radius: 8px;
  object-fit: cover;
  background: var(--card);
}
.map-preview__text {
  display: grid;
  gap: 3px;
  min-width: 0;
}
.map-preview__name {
  font: var(--type-small-title);
}
.map-preview__more {
  font: 600 13px/1.2 var(--font-sans);
  color: var(--green);
}
.map-preview-pop-enter-active {
  transition: opacity 0.16s ease, translate 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.map-preview-pop-leave-active {
  transition: opacity 0.14s ease;
}
.map-preview-pop-enter,
.map-preview-pop-leave-to {
  opacity: 0;
}
.map-preview-pop-enter {
  translate: 0 8px;
}
.map-card-popup .leaflet-popup-content-wrapper {
  padding: 0;
  overflow: hidden;
  border-radius: 14px;
}
.map-card-popup .leaflet-popup-content {
  width: auto !important;
  margin: 0;
  line-height: normal;
}
.map-card-popup .leaflet-popup-close-button {
  top: 6px !important;
  right: 6px !important;
  width: 30px !important;
  height: 30px !important;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92) !important;
  color: var(--ink) !important;
  font: 400 22px/30px var(--font-sans) !important;
}
.landmark-map__fallback {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  margin: 0;
  padding: 24px;
  text-align: center;
  color: var(--ink-soft);
}
.landmark-map__help {
  margin: 10px 0 0;
  font: 400 15px/1.5 var(--font-sans);
  color: var(--ink-soft);
}
@media (max-width: 600px) {
  .landmark-map__canvas {
    height: 540px;
  }
}
</style>
