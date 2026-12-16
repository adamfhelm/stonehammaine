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

const ICON_FOR = Object.fromEntries(categories.map((c) => [c.id, c.icon]));

const TOUR_ZOOM = 11; // wide enough that the lake and a town 30–45 minutes away fit on one screen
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
  },
  data() {
    return { failed: false };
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
    selectedId(id, old) {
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

    this.map = map;
    this.pinLayer = L.layerGroup().addTo(map);
    this.markers = new Map();
    this.popup = L.popup({
      className: "map-card-popup",
      maxWidth: 300,
      minWidth: 240,
      offset: [0, -40],
      autoPan: false, // fitSelected() pans so both the card and its pin are in view
    });
    // Closing the popup (×, Esc, clicking the map) clears the selection in the parent.
    map.on("popupclose", (e) => {
      if (e.popup === this.popup && this.selectedId) this.$emit("select", null);
    });
    this.tourLayer = L.layerGroup().addTo(map);
    // Pins that would overlap at the new zoom are grouped again.
    map.on("zoomend", () => this.cluster());
    // After a town tour, a click on the map itself (not a pin, label or card) rolls back to the lake.
    map.on("click", () => {
      if (this.tourShown && !this.selectedId) this.rollBack();
    });
    // Dragging the map by hand stops a running town animation.
    map.on("dragstart", () => {
      if (this.tourAnimating) this.tourToken++;
    });
    this.drawPins();
  },
  beforeDestroy() {
    if (this.map) this.map.remove();
  },
  methods: {
    drawPins() {
      if (!this.pinLayer) return;
      const L = this.L;
      this.map.closePopup(this.popup);
      this.pinLayer.clearLayers();
      this.markers.clear();
      this.placeMarkers = [];
      for (const place of this.places) {
        const { lat, lng } = place.coordinates || {};
        if (typeof lat !== "number" || typeof lng !== "number") continue;
        const marker = L.marker([lat, lng], {
          icon: L.divIcon({ className: "map-pin", html: pinHtml(place.category), iconSize: [36, 46], iconAnchor: [18, 45] }),
          keyboard: true,
          riseOnHover: true,
        });
        marker.on("click", () => this.$emit("select", place.id));
        marker.on("add", () => {
          const el = marker.getElement();
          el.setAttribute("role", "button");
          el.setAttribute("aria-label", `${place.name}: show details`);
          // Leaflet only opens bound popups on Enter; these pins open the slot card instead.
          el.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              this.$emit("select", place.id);
            }
          });
        });
        this.markers.set(place.id, marker);
        this.placeMarkers.push({ id: place.id, name: place.name, marker });
      }
      this.cluster();
      if (this.markers.size) {
        const bounds = L.latLngBounds([...this.markers.values()].map((m) => m.getLatLng()));
        this.map.flyToBounds(bounds, { padding: [70, 70], maxZoom: 13, duration: 0.6 });
      } else {
        this.map.flyTo([this.center.lat, this.center.lng], this.zoom, { duration: 0.6 });
      }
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
      for (const item of this.placeMarkers) {
        const point = map.latLngToLayerPoint(item.marker.getLatLng());
        const group = item.id !== this.selectedId && groups.find((g) => !g.selected && g.point.distanceTo(point) < NEAR);
        if (group) group.items.push(item);
        else groups.push({ point, items: [item], selected: item.id === this.selectedId });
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
      }
    },
    showSelected() {
      if (!this.map) return;
      this.cluster();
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

      this.tourShown = null;
      this.map.closePopup(this.popup);
      this.forgetTownPins();
      this.tourLayer.clearLayers();
      map.stop();
      const startPin = L.marker(from, {
        icon: L.divIcon({ className: "map-home", html: "<span></span>", iconSize: [18, 18], iconAnchor: [9, 9] }),
        interactive: false,
        keyboard: false,
      })
        .bindTooltip(start.name, { permanent: true, ...awayFrom(from, to), className: "map-label" })
        .addTo(this.tourLayer);
      const line = L.polyline([from, from], { className: "map-route", interactive: false }).addTo(this.tourLayer);

      if (reduce) {
        line.setLatLngs([from, to]);
        map.fitBounds(L.latLngBounds([from, to]), { paddingTopLeft: [115, 100], paddingBottomRight: [115, 40], animate: false });
      } else {
        map.flyTo(from, TOUR_ZOOM, { duration: 0.8 });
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
            map.setView(here, TOUR_ZOOM, { animate: false });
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
        pin.on("click", () => this.$emit("select", pinId));
        pin.on("add", () => {
          const el = pin.getElement();
          el.setAttribute("role", "button");
          el.setAttribute("aria-label", `${town.name}: show details`);
          el.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              this.$emit("select", pinId);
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
          this.$emit("select", pinId);
        });
      }
      this.tourShown = { from, to, line, townPin: pin };

      // Finally pull back so the lake and the town are both in view, with room for their labels.
      if (!reduce) {
        await sleep(600);
        if (!alive()) return;
        map.flyToBounds(L.latLngBounds([from, to]), {
          paddingTopLeft: [115, 100],
          paddingBottomRight: [115, 40],
          maxZoom: TOUR_ZOOM,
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
      const { from, to, line, townPin } = shown;
      const home = () => {
        this.tourLayer.clearLayers();
        this.$emit("tourend");
      };
      this.map.closePopup(this.popup);
      this.forgetTownPins();
      this.tourLayer.removeLayer(townPin);
      map.stop();
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        home();
        map.setView([this.center.lat, this.center.lng], this.zoom, { animate: false });
        return;
      }
      map.flyTo(to, TOUR_ZOOM, { duration: 0.6 });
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
          map.setView(here, TOUR_ZOOM, { animate: false });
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
    },
    forgetTownPins() {
      if (!this.markers) return;
      for (const id of [...this.markers.keys()]) if (id.startsWith("town:")) this.markers.delete(id);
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
  background: #e8eadf;
  font-family: var(--font-sans);
}
.landmark-map__canvas:focus-visible {
  outline: 3px solid #e0a526;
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
.map-cluster {
  display: grid;
  place-items: center;
  border: 3px solid #fff;
  border-radius: 50%;
  background: #2f5233;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
  color: #fff;
  font: 700 16px/1 var(--font-sans);
  cursor: pointer;
}
.map-cluster:hover {
  background: #1e3a22;
  border-color: #e0a526;
}
.map-cluster:focus-visible {
  outline: 3px solid #e0a526;
  outline-offset: 2px;
}
.map-pin__shape {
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
  position: absolute;
  top: 8px;
  left: 8px;
  width: 20px;
  height: 20px;
}
.map-pin:hover .map-pin__shape,
.map-pin--active .map-pin__shape {
  fill: #1e3a22;
  stroke: #e0a526;
  stroke-width: 3;
}
.map-pin:focus-visible {
  outline: 3px solid #e0a526;
  outline-offset: 2px;
  border-radius: 50%;
}
.map-pin--town .map-pin__shape {
  fill: #b7791f;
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
  stroke: #1e3a22;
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
  font: 700 15px/1.3 var(--font-serif);
}
@media (prefers-reduced-motion: reduce) {
  .map-pin--town {
    animation: none;
  }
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
