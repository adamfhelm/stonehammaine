<template>
  <!-- A topic page's places, shown as a list and on a map (Places to See, Rest & Unwind, Local
       Businesses and the rest). The items come from the page (utils/map-places.js).
       Computers (1024px and up): the list on the left, the map fixed beside it while the list scrolls;
       pointing at a card lights up its pin, and choosing a pin lights up and scrolls to its card.
       Phones and tablets: the list first, with a floating Map button; the map fills the screen with
       the places as swipe cards along the bottom, and swiping moves the map to that place. -->
  <div ref="root" class="places" :class="{ 'places--map': view === 'map' }">
    <div class="places__list">
      <!-- The list follows the map: only places whose pins are in view (plus the chosen one). -->
      <div class="places__bar">
        <p class="places__count">
          <template v-if="filtered">{{ shown.length }} of {{ items.length }} {{ noun(items.length) }} in this map area</template>
          <template v-else>{{ items.length }} {{ noun(items.length) }}<span class="places__hint"> · Point at a place to find it on the map</span></template>
        </p>
        <button v-if="filtered" type="button" class="places__all" @click="showAll">
          Show all {{ items.length }}
        </button>
      </div>
      <p v-if="!shown.length" class="places__empty">No places in this part of the map. Zoom out, or show all {{ items.length }}.</p>
      <ul class="places__grid">
        <li
          v-for="item in shown"
          :key="item.id"
          :data-id="item.id"
          class="place-card"
          :class="{ 'is-hot': hotId === item.id, 'is-selected': selectedId === item.id }"
          @mouseenter="hotId = item.id"
          @mouseleave="hotId = null"
          @focusin="hotId = item.id"
          @focusout="hotId = null"
        >
          <!-- Several photos: the photo opens the whole set large, with a count on it. -->
          <button
            v-if="item.photo && (item.photos || []).length > 1"
            type="button"
            class="place-card__photos"
            :aria-label="`See all ${item.photos.length} photos of ${item.name}`"
            @click="showPhotos(item, $event.currentTarget)"
          >
            <img
              class="place-card__image"
              :src="mediaUrl(item.photo)"
              :alt="item.photoAlt || ''"
              :style="item.photoPosition ? { objectPosition: item.photoPosition } : null"
              width="640"
              height="480"
              loading="lazy"
              decoding="async"
            />
            <span class="place-card__count" aria-hidden="true">
              <SiteIcon name="camera" :size="16" :stroke-width="2" />
              {{ item.photos.length }} photos
            </span>
          </button>
          <img
            v-else-if="item.photo"
            class="place-card__image"
            :src="mediaUrl(item.photo)"
            :alt="item.photoAlt || ''"
            :style="item.photoPosition ? { objectPosition: item.photoPosition } : null"
            width="640"
            height="480"
            loading="lazy"
            decoding="async"
          />
          <div class="place-card__body">
            <p class="place-card__kind">{{ item.kindLabel }}</p>
            <h3 class="place-card__name">
              <NuxtLink v-if="item.detailPath" :to="item.detailPath" class="place-card__link">{{ item.name }}</NuxtLink>
              <template v-else>{{ item.name }}</template>
              <SampleTag v-if="item.placeholder" />
            </h3>
            <p class="place-card__text">{{ item.description }}</p>
            <p v-if="item.photoCredit" class="place-card__credit">
              Photo: <a :href="item.photoCredit.source" target="_blank" rel="noopener">{{ item.photoCredit.author }}</a>,
              <a :href="item.photoCredit.licenseUrl" target="_blank" rel="noopener license">{{ item.photoCredit.license }}</a>
            </p>
            <div class="place-card__actions">
              <button v-if="mappable(item)" type="button" class="place-card__show" @click="showOnMap(item.id)">
                <SiteIcon name="map-pin" :size="18" :stroke-width="2" />
                Show on map<span class="visually-hidden">: {{ item.name }}</span>
              </button>
              <NuxtLink v-if="item.detailPath" :to="item.detailPath" class="place-card__dir" tabindex="-1" aria-hidden="true">
                View details
                <SiteIcon name="arrow-right" :size="17" :stroke-width="2" />
              </NuxtLink>
              <a v-else-if="mappable(item) && !item.placeholder" :href="directionsUrl(item, apple)" class="place-card__dir" target="_blank" rel="noopener">
                <SiteIcon name="navigation" :size="17" :stroke-width="2" />
                Directions<span class="visually-hidden"> to {{ item.name }} (opens in a new tab)</span>
              </a>
              <a v-if="item.website && (!mappable(item) || item.websiteLabel)" :href="item.website" class="place-card__dir" target="_blank" rel="noopener">
                <SiteIcon name="globe" :size="17" :stroke-width="2" />
                {{ item.websiteShort || "Website" }}<span class="visually-hidden">: {{ item.websiteLabel || "website" }} for {{ item.name }} (opens in a new tab)</span>
              </a>
            </div>
          </div>
        </li>
      </ul>
    </div>

    <div class="places__map">
      <LandmarkMap
        ref="map"
        class="landmark-map--fill"
        :center="explore.center"
        :zoom="explore.zoom"
        :label="label"
        :places="mappableItems"
        :selected-id="selectedId"
        :highlight-id="hotId"
        :no-popup="!wide"
        :pad-bottom="wide ? 0 : STRIP_SPACE"
        hide-help
        @select="onPinSelect"
        @hover="hotId = $event"
        @inview="inView = $event"
      >
        <MapPlaceCard
          v-if="wide && selected"
          ref="card"
          :key="selected.id"
          :place="selected"
          :category-label="selected.kindLabel"
          @resize="$refs.map && $refs.map.refresh()"
          @enlarge="photo = $event"
        />
      </LandmarkMap>

      <!-- Phones: the places along the bottom of the map. The one in the middle is the chosen place. -->
      <ul ref="strip" class="places__strip" aria-label="Places on the map" @scroll.passive="onStripScroll">
        <li
          v-for="item in shownOnMap"
          :key="item.id"
          :data-id="item.id"
          class="strip-card"
          :class="{ 'is-selected': selectedId === item.id }"
        >
          <button type="button" class="strip-card__main" :aria-pressed="String(selectedId === item.id)" @click="pickStrip(item.id)">
            <img v-if="item.photo" class="strip-card__image" :src="mediaUrl(item.photo)" :style="item.photoPosition ? { objectPosition: item.photoPosition } : null" alt="" width="84" height="84" loading="lazy" decoding="async" />
            <span class="strip-card__text">
              <span class="strip-card__kind">{{ item.kindLabel }}</span>
              <strong class="strip-card__name">{{ item.name }}</strong>
              <span class="strip-card__desc">{{ item.description }}</span>
            </span>
          </button>
          <NuxtLink v-if="item.detailPath" :to="item.detailPath" class="strip-card__dir">
            <SiteIcon name="arrow-right" :size="18" :stroke-width="2" />
            <span class="visually-hidden">Details for {{ item.name }}</span>
          </NuxtLink>
          <a v-else-if="!item.placeholder" :href="directionsUrl(item, apple)" class="strip-card__dir" target="_blank" rel="noopener">
            <SiteIcon name="navigation" :size="18" :stroke-width="2" />
            <span class="visually-hidden">Directions to {{ item.name }} (opens in a new tab)</span>
          </a>
        </li>
      </ul>
    </div>

    <!-- Phones: switch between the list and the map, always within reach of a thumb. -->
    <button v-show="fabShown" type="button" class="places__fab" @click="setView(view === 'map' ? 'list' : 'map')">
      <SiteIcon :name="view === 'map' ? 'layout-grid' : 'map'" :size="19" :stroke-width="2" />
      {{ view === "map" ? "List" : "Map" }}
    </button>

    <p class="visually-hidden" aria-live="polite">{{ announcement }}</p>
    <PhotoViewer :photo="photo" @close="closePhoto" />
  </div>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import SampleTag from "./SampleTag.vue";
import LandmarkMap from "./LandmarkMap.vue";
import MapPlaceCard from "./MapPlaceCard.vue";
import PhotoViewer from "./PhotoViewer.vue";
import pages from "~/content/pages.json";
import { mediaUrl } from "~/utils/content";
import { directionsUrl, prefersAppleMaps } from "~/utils/directions";

const WIDE = "(min-width: 1024px)";
const STRIP_SPACE = 150; // the swipe cards' height plus their gap, kept clear when fitting pins

export default {
  name: "PlacesExplorer",
  components: { SiteIcon, SampleTag, LandmarkMap, MapPlaceCard, PhotoViewer },
  props: {
    items: { type: Array, required: true }, // utils/map-places.js listingPlace / mapPlace
    label: { type: String, default: "Topographic map" },
  },
  data() {
    return {
      STRIP_SPACE,
      view: this.$route.query.view === "map" ? "map" : "list",
      wide: false,
      selectedId: null,
      hotId: null,
      inView: null, // ids of the places in the map's view; null until the map reports
      needsFit: true,
      photo: null,
      apple: false,
      fabShown: false,
      announcement: "",
    };
  },
  computed: {
    explore() {
      return pages["/explore"].map;
    },
    // The list and the swipe cards: places in the map's view, and always the chosen place.
    // Places without a location stay in the list whatever the map shows.
    shown() {
      if (!this.inView) return this.items;
      return this.items.filter((p) => !this.mappable(p) || this.inView.includes(p.id) || p.id === this.selectedId);
    },
    mappableItems() {
      return this.items.filter(this.mappable);
    },
    shownOnMap() {
      return this.shown.filter(this.mappable);
    },
    filtered() {
      return this.shown.length < this.items.length;
    },
    selected() {
      return this.items.find((p) => p.id === this.selectedId) || null;
    },
  },
  watch: {
    selectedId() {
      this.photo = null;
    },
    // The list changed under the pointer or the open place: tidy up after it.
    shown(list) {
      if (this.hotId && !list.some((p) => p.id === this.hotId)) this.hotId = null;
      if (!this.selectedId) return;
      this.$nextTick(() => {
        if (this.wide) this.scrollToCard(this.selectedId, "nearest");
        else if (this.view === "map") this.scrollStripTo(this.selectedId, false);
      });
    },
  },
  mounted() {
    this.apple = prefersAppleMaps();
    // The phone map fills the screen below the site header, whose height varies with the screen.
    const header = document.querySelector(".site-header");
    if (header) this.$el.style.setProperty("--header-h", `${header.offsetHeight}px`);
    this.mq = window.matchMedia(WIDE);
    this.onMedia = () => {
      this.wide = this.mq.matches;
      this.needsFit = true;
      // The map may have been hidden, or changed shape: measure and fit it again once it shows.
      this.$nextTick(() => this.refit());
    };
    this.mq.addEventListener("change", this.onMedia);
    this.wide = this.mq.matches;
    // The floating button shows only while this part of the page is on screen.
    this.observer = new IntersectionObserver(([entry]) => (this.fabShown = entry.isIntersecting));
    this.observer.observe(this.$refs.root);
    // A shared link to the map view (?view=map) opens on the map.
    if (!this.wide && this.view === "map") this.$nextTick(() => this.enterMap(true));
  },
  beforeDestroy() {
    if (this.mq) this.mq.removeEventListener("change", this.onMedia);
    if (this.observer) this.observer.disconnect();
    clearTimeout(this.stripTimer);
  },
  methods: {
    mediaUrl,
    directionsUrl,
    noun(n) {
      return n === 1 ? "place" : "places";
    },
    mappable(item) {
      return !!(item.coordinates && typeof item.coordinates.lat === "number");
    },
    refit() {
      const map = this.$refs.map;
      if (!map) return;
      map.resize();
      // Fit all the pins the first time the map shows (and after "Show all" or a layout change);
      // otherwise keep the area the visitor moved to, which the list is following.
      if (this.needsFit) {
        map.fitAll();
        this.needsFit = false;
      }
      if (!this.wide && this.view === "map") {
        if (!this.selectedId && this.mappableItems.length) this.selectedId = this.mappableItems[0].id;
        this.scrollStripTo(this.selectedId, false);
      }
    },
    // Back to every place: zoom the map out to all the pins (or, while it's hidden, when it next shows).
    showAll() {
      this.needsFit = true;
      this.inView = null;
      this.announcement = `Showing all ${this.items.length} places.`;
      if (this.wide || this.view === "map") this.refit();
    },
    // ---- phones: list or map ----
    setView(view) {
      if (view === this.view) return;
      this.view = view;
      this.announcement = view === "map" ? "Showing the map." : "Showing the list.";
      const url = new URL(window.location.href);
      if (view === "map") url.searchParams.set("view", "map");
      else url.searchParams.delete("view");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      if (view === "map") this.$nextTick(() => this.enterMap(true));
      else this.$nextTick(() => this.scrollToCard(this.selectedId, "center"));
    },
    enterMap(scroll) {
      this.refit();
      if (scroll) this.scrollPageTo(this.$el.querySelector(".places__map"));
    },
    // ---- the map ----
    onPinSelect(id) {
      // On phones there is always a chosen place (the middle swipe card); a click on the map keeps it.
      if (!this.wide && !id) return;
      this.selectedId = id;
      if (!id) return;
      if (this.wide) this.scrollToCard(id, "nearest");
      else this.scrollStripTo(id, true);
    },
    // A card's "Show on map": on computers open its pin's card beside the list; on phones switch to the map.
    showOnMap(id) {
      this.selectedId = id;
      if (!this.wide) this.setView("map");
      this.$nextTick(() => this.scrollStripTo(id, false));
    },
    closePhoto(index) {
      const fromCard = this.photo && !this.photo.fromList;
      this.photo = null;
      if (fromCard && this.$refs.card && typeof index === "number") this.$refs.card.go(index);
    },
    // A list card's photo: the place's whole set, large. Focus goes back to the photo on close.
    showPhotos(item, returnTo) {
      this.photo = {
        photos: item.photos.map((p) => ({ src: mediaUrl(p.large || p.src), alt: p.alt, credit: p.credit })),
        index: 0,
        caption: item.name,
        returnTo,
        fromList: true,
      };
    },
    // ---- the swipe cards ----
    pickStrip(id) {
      this.selectedId = id;
      this.scrollStripTo(id, true);
    },
    scrollStripTo(id, smooth) {
      const strip = this.$refs.strip;
      const card = id && strip && strip.querySelector(`[data-id="${id}"]`);
      if (!card) return;
      const left = card.offsetLeft - (strip.clientWidth - card.offsetWidth) / 2;
      strip.scrollTo({ left, behavior: smooth && !this.reducedMotion() ? "smooth" : "auto" });
    },
    // Once a swipe settles, the card nearest the middle becomes the chosen place.
    onStripScroll() {
      clearTimeout(this.stripTimer);
      this.stripTimer = setTimeout(() => {
        const strip = this.$refs.strip;
        if (!strip || this.wide || this.view !== "map") return;
        const middle = strip.scrollLeft + strip.clientWidth / 2;
        let best = null;
        let bestDistance = Infinity;
        for (const card of strip.children) {
          const distance = Math.abs(card.offsetLeft + card.offsetWidth / 2 - middle);
          if (distance < bestDistance) {
            bestDistance = distance;
            best = card.dataset.id;
          }
        }
        if (best && best !== this.selectedId) this.selectedId = best;
      }, 120);
    },
    // ---- scrolling the page ----
    headerBottom() {
      const header = document.querySelector(".site-header");
      return header ? header.getBoundingClientRect().bottom : 0;
    },
    scrollPageTo(el) {
      if (!el) return;
      const top = window.scrollY + el.getBoundingClientRect().top - this.headerBottom();
      window.scrollTo({ top, behavior: "auto" });
    },
    // Bring a list card into view under the header; "nearest" moves only as far as needed.
    scrollToCard(id, mode) {
      const card = id && this.$el.querySelector(`.places__grid [data-id="${id}"]`);
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const top = this.headerBottom() + 12;
      const behavior = this.reducedMotion() ? "auto" : "smooth";
      if (mode === "center") {
        window.scrollTo({ top: window.scrollY + rect.top - top - Math.max(0, (window.innerHeight - top - rect.height) / 2), behavior: "auto" });
      } else if (rect.top < top) {
        window.scrollBy({ top: rect.top - top, behavior });
      } else if (rect.bottom > window.innerHeight - 12) {
        window.scrollBy({ top: Math.min(rect.bottom - window.innerHeight + 12, rect.top - top), behavior });
      }
    },
    reducedMotion() {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    },
  },
};
</script>

<style>
.places {
  position: relative;
}
.places__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  min-height: 40px;
  margin: 0 0 18px;
}
.places__all {
  min-height: 40px;
  padding: 0 16px;
  border: 1px solid var(--green);
  border-radius: 999px;
  background: #fff;
  color: var(--green);
  font: 600 15px/1 var(--font-sans);
  cursor: pointer;
}
.places__all:hover {
  background: var(--green-tint);
}
.places__all:focus-visible {
  outline: 3px solid #e0a526;
  outline-offset: 2px;
}
.places__empty {
  margin: 0 0 18px;
  padding: 18px 20px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-lg, 14px);
  color: var(--ink-soft);
}
.places__count {
  margin: 0;
  color: var(--ink-soft);
  font: 600 16px/1.3 var(--font-sans);
}
.places__hint {
  font-weight: 400;
}
.places__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 20px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* ---- list cards ---- */
.place-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 2px solid transparent;
  border-radius: var(--radius-lg, 14px);
  background: #fff;
  box-shadow: 0 1px 0 var(--line, #e4dfd3), 0 4px 14px rgba(31, 36, 33, 0.07);
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
}
.place-card.is-hot,
.place-card.is-selected {
  border-color: var(--green);
  box-shadow: 0 8px 22px rgba(31, 36, 33, 0.14);
}
.place-card.is-hot {
  transform: translateY(-2px);
}
.place-card__photos {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: zoom-in;
}
.place-card__photos:focus-visible {
  outline: 3px solid var(--forest, #2f4a3a);
  outline-offset: -3px;
}
.place-card__count {
  position: absolute;
  right: 10px;
  bottom: 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 999px;
  background: rgba(20, 24, 22, 0.72);
  color: #fff;
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1;
}
.place-card__photos:hover .place-card__count {
  background: rgba(20, 24, 22, 0.88);
}
.place-card__image {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  height: auto;
  object-fit: cover;
}
.place-card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 14px 18px 16px;
}
.place-card__kind {
  margin: 0 0 4px;
  color: var(--green);
  font: 700 12px/1.2 var(--font-sans);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.place-card__name {
  margin: 0 0 6px;
  font: 700 1.15rem/1.25 var(--font-serif);
}
.place-card__text {
  display: -webkit-box;
  margin: 0 0 14px;
  overflow: hidden;
  color: var(--ink-soft);
  font-size: 15px;
  line-height: 1.5;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}
.place-card__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--line, #e4dfd3);
}
.place-card__show {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 14px;
  border: 1px solid var(--green);
  border-radius: 999px;
  background: #fff;
  color: var(--green);
  font: 600 15px/1 var(--font-sans);
  cursor: pointer;
}
.place-card__show:hover {
  background: var(--green-tint);
}
.place-card__link {
  color: inherit;
  text-decoration: none;
}
.place-card__link:hover {
  text-decoration: underline;
}
.place-card__credit {
  margin: -6px 0 12px;
  color: var(--ink-soft);
  font-size: 12px;
}
.place-card__credit a {
  color: inherit;
}
.place-card__dir {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--green);
  font: 600 15px/1.2 var(--font-sans);
}

/* ---- the swipe cards (phones, on the map) ---- */
.places__strip {
  position: absolute;
  right: 0;
  bottom: 26px; /* clear of the map credit line */
  left: 0;
  z-index: 1;
  display: flex;
  gap: 10px;
  margin: 0;
  padding: 4px 16px;
  overflow-x: auto;
  list-style: none;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}
.places__strip::-webkit-scrollbar {
  display: none;
}
.strip-card {
  position: relative;
  flex: 0 0 min(86%, 360px);
  border: 2px solid transparent;
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 6px 20px rgba(20, 28, 22, 0.25);
  scroll-snap-align: center;
}
.strip-card.is-selected {
  border-color: var(--green);
}
.strip-card__main {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px 52px 8px 8px;
  border: 0;
  background: none;
  color: var(--ink);
  text-align: left;
  cursor: pointer;
}
.strip-card__image {
  flex: none;
  width: 84px;
  height: 84px;
  border-radius: 10px;
  object-fit: cover;
}
.strip-card__text {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.strip-card__kind {
  color: var(--green);
  font: 700 11px/1.2 var(--font-sans);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.strip-card__name {
  font: 700 16px/1.25 var(--font-serif);
}
.strip-card__desc {
  display: -webkit-box;
  overflow: hidden;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.4;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.strip-card__dir {
  position: absolute;
  top: 50%;
  right: 10px;
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--green-tint);
  color: var(--green);
  transform: translateY(-50%);
}

/* ---- the floating List / Map button (phones) ---- */
.places__fab {
  position: fixed;
  bottom: calc(20px + env(safe-area-inset-bottom, 0px));
  left: 50%;
  z-index: 40; /* under the site header and its menus */
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 48px;
  padding: 0 24px;
  border: 0;
  border-radius: 999px;
  background: #1f3824;
  color: #fff;
  font: 600 16px/1 var(--font-sans);
  box-shadow: 0 8px 22px rgba(20, 28, 22, 0.35);
  transform: translateX(-50%);
  cursor: pointer;
}
/* On the map, which fills the screen, the button sits inside it just above the swipe cards. */
.places--map .places__fab {
  position: absolute;
  bottom: calc(26px + 142px + 10px);
}
.places__fab:focus-visible,
.place-card__show:focus-visible,
.strip-card__main:focus-visible {
  outline: 3px solid #e0a526;
  outline-offset: 2px;
}

/* ---- computers: side by side ---- */
@media (min-width: 1024px) {
  .places {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(400px, 44%);
    gap: 28px;
    align-items: start;
  }
  .places__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .places__map {
    position: sticky;
    top: 96px;
    height: calc(100vh - 120px);
    min-height: 460px;
    overflow: hidden;
    border-radius: var(--radius-lg, 14px);
  }
  .places__strip,
  .places__fab {
    display: none !important;
  }
}

/* ---- phones and tablets: one at a time ---- */
@media (max-width: 1023px) {
  .places__hint {
    display: none;
  }
  .places__map {
    display: none;
    position: relative;
    height: calc(100svh - var(--header-h, 72px));
    min-height: 420px;
    margin: 0 -28px;
  }
  .places--map .places__list {
    display: none;
  }
  .places--map .places__map {
    display: block;
  }
  .places__list {
    padding-bottom: 72px; /* room to scroll the last card above the floating button */
  }
}
@media (max-width: 600px) {
  .places__map {
    margin: 0 -16px;
  }
  .places__grid {
    grid-template-columns: 1fr;
  }
}
@media (prefers-reduced-motion: reduce) {
  .place-card {
    transition: none;
  }
  .place-card.is-hot {
    transform: none;
  }
}
</style>
