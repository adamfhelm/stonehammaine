<template>
  <div class="explore-map">
    <!-- Desktop: this panel sits beside the map. Phones: intro, categories, map, places, tips, in that order. -->
    <p class="explore-map__intro">
      <template v-for="(part, i) in introParts">
        <a
          v-if="part.town"
          :key="i"
          href="#explore-map"
          class="explore-map__town"
          @click.prevent="showTown(part.town)"
        >{{ part.text }}<span class="visually-hidden"> (show on the map)</span></a>
        <span v-else :key="i">{{ part.text }}</span>
      </template>
    </p>

    <div class="explore-map__filters-wrap">
      <h2 id="explore-map-filters" class="explore-map__heading">Show on the map</h2>
      <div class="explore-map__filters" role="group" aria-labelledby="explore-map-filters">
        <button
          v-for="cat in categories"
          :key="cat.id"
          type="button"
          class="explore-map__filter"
          :aria-pressed="String(cat.id === active)"
          aria-controls="explore-map-list"
          @click="choose(cat.id)"
        >
          <SiteIcon :name="cat.icon" :size="22" :stroke-width="1.75" />
          <span>{{ cat.label }}</span>
        </button>
      </div>
    </div>

    <div class="explore-map__stage">
      <LandmarkMap
        ref="map"
        class="landmark-map--fill"
        :center="config.center"
        :zoom="config.zoom"
        :label="config.label"
        :places="visible"
        :selected-id="selectedId"
        hide-help
        @select="selectedId = $event"
        @tourend="announcement = `Map back at ${config.start.name}.`"
      >
        <TownCard
          v-if="selectedTown"
          :key="selectedTown.id"
          :town="selectedTown"
          @resize="$refs.map && $refs.map.refresh()"
          @enlarge="photo = $event"
        />
        <MapPlaceCard
          v-else-if="selected"
          ref="card"
          :key="selected.id"
          :place="selected"
          :category-label="labelFor(selected.category)"
          @resize="$refs.map && $refs.map.refresh()"
          @enlarge="photo = $event"
        />
      </LandmarkMap>
    </div>

    <p class="visually-hidden" aria-live="polite">{{ announcement }}</p>

    <div id="explore-map-list" class="explore-map__list" aria-live="polite">
      <p v-if="!active" class="explore-map__hint">Choose a category to show its places, or a town name to see how close it is.</p>
      <template v-else>
        <p class="explore-map__hint">
          {{ visible.length }} {{ visible.length === 1 ? "place" : "places" }} for {{ labelFor(active) }}<template v-if="visible.length">. Choose a pin on the map, or a name here:</template><template v-else>.</template>
        </p>
        <ul v-if="visible.length">
          <li v-for="place in visible" :key="place.id">
            <button
              type="button"
              class="explore-map__place"
              :aria-pressed="String(place.id === selectedId)"
              @click="selectedId = place.id"
            >
              {{ place.name }}<SampleTag v-if="place.placeholder" />
            </button>
          </li>
        </ul>
      </template>
    </div>

    <details class="explore-map__tips">
      <summary>Map tips</summary>
      <p>
        Drag to move around. Zoom with the + and − buttons, a pinch, or a double-click. Click the map first to zoom
        with a scroll wheel. With the keyboard, focus the map, then use the arrow keys and + / −; Tab moves between
        pins and Enter opens one.
      </p>
    </details>

    <PhotoViewer :photo="photo" @close="closePhoto" />
  </div>
</template>

<script>
// Explore page: intro with town links, category filters, topographic map and the list of places shown.
// Pins come from content/map-places.json; event pins (with eventId) take their date from
// content/events.json and disappear once the event is over. Towns come from the page's map.towns.
import SiteIcon from "./SiteIcon.vue";
import SampleTag from "./SampleTag.vue";
import LandmarkMap from "./LandmarkMap.vue";
import MapPlaceCard from "./MapPlaceCard.vue";
import TownCard from "./TownCard.vue";
import PhotoViewer from "./PhotoViewer.vue";
import towns from "~/content/towns.json";
import categories from "~/content/categories.json";
import places from "~/content/map-places.json";
import stories from "~/content/photo-stories.json";
import { events } from "~/utils/content";
import { upcomingEvents } from "~/utils/events";

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export default {
  name: "ExploreMap",
  components: { SiteIcon, SampleTag, LandmarkMap, MapPlaceCard, TownCard, PhotoViewer },
  props: {
    config: { type: Object, required: true },
    intro: { type: String, default: "" },
  },
  data() {
    const q = this.$route.query.category;
    return {
      categories,
      active: categories.some((c) => c.id === q) ? q : null,
      selectedId: null,
      announcement: "",
      photo: null,
    };
  },
  computed: {
    // The intro as text pieces, with each town in content/towns.json turned into a map link.
    introParts() {
      if (!towns.length) return [{ text: this.intro }];
      const pattern = new RegExp(`(${towns.map((t) => escapeRegExp(t.name)).join("|")})`, "g");
      return this.intro
        .split(pattern)
        .filter(Boolean)
        .map((text) => ({ text, town: towns.find((t) => t.name === text) }));
    },
    allPlaces() {
      const upcoming = new Map(upcomingEvents(events).map((e) => [e.id, e]));
      return places
        .map((p) => (p.eventId ? { ...p, event: upcoming.get(p.eventId) } : p))
        .filter((p) => !p.eventId || p.event);
    },
    visible() {
      if (!this.active) return [];
      // Photo stories (content/photo-stories.json): a spot shows under a button when any of its
      // photos is tagged with that category, and its card swipes through just those photos.
      const storyPins = stories
        .map((s) => ({ s, photos: s.photos.filter((ph) => ph.categories.includes(this.active)) }))
        .filter(({ photos }) => photos.length)
        .map(({ s, photos }) => ({
          id: `story:${s.id}`,
          category: this.active,
          name: s.title,
          description: s.story || "Story coming soon.",
          coordinates: s.coordinates,
          photos,
        }));
      return [...storyPins, ...this.allPlaces.filter((p) => p.category === this.active)];
    },
    selected() {
      return this.visible.find((p) => p.id === this.selectedId) || null;
    },
    // Town pins use ids like "town:bethel"; only towns with a `guide` get a card.
    selectedTown() {
      const id = this.selectedId && this.selectedId.startsWith("town:") && this.selectedId.slice(5);
      const town = id && towns.find((t) => t.id === id);
      return town && town.guide ? town : null;
    },
  },
  watch: {
    // A different pin closes any enlarged photos.
    selectedId() {
      this.photo = null;
    },
    // A link to /explore?category=... while already on this page (e.g. "Start exploring" in the menu)
    // switches the map to that category.
    "$route.query.category"(id) {
      if (id && categories.some((c) => c.id === id) && id !== this.active) {
        this.selectedId = null;
        this.active = id;
      }
    },
    // A listing's address link (?category=...&place=...) while already here: open that pin.
    "$route.query.place"(id) {
      if (id) this.$nextTick(() => this.openPlace(id));
    },
  },
  created() {
    // Arriving from a listing: open its pin (the map draws with it selected).
    const id = this.$route.query.place;
    if (id && this.visible.some((p) => p.id === id)) this.selectedId = id;
  },
  mounted() {
    // Arriving from a listing (?place=) or a home page card (?view=map): wait for the router's
    // scroll-to-top after the page change, then bring the map into view.
    if (this.selectedId || this.$route.query.view === "map") {
      this.scrollTimer = setTimeout(() => {
        this.bringMapIntoView();
        // The card grows as its photo loads: fit it inside the map again once it has.
        this.fitTimer = setTimeout(() => this.$refs.map && this.$refs.map.fitSelected(), 600);
      }, 450);
    }
  },
  beforeDestroy() {
    clearTimeout(this.scrollTimer);
    clearTimeout(this.fitTimer);
  },
  methods: {
    openPlace(id) {
      if (!this.visible.some((p) => p.id === id)) return;
      this.selectedId = id;
      this.bringMapIntoView();
      clearTimeout(this.fitTimer);
      this.fitTimer = setTimeout(() => this.$refs.map && this.$refs.map.fitSelected(), 600);
    },
    // On phones the map sits below the intro and buttons: scroll it up under the header.
    bringMapIntoView() {
      const stage = this.$el.querySelector(".explore-map__stage");
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const header = document.querySelector(".site-header");
      const top = header ? header.getBoundingClientRect().bottom : 0;
      if (rect.top >= top - 1 && rect.bottom <= window.innerHeight + 1) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: window.scrollY + rect.top - top - 8, behavior: reduce ? "auto" : "smooth" });
    },
    // Leave the card on the photo that was showing large.
    closePhoto(index) {
      this.photo = null;
      if (this.$refs.card && typeof index === "number") this.$refs.card.go(index);
    },
    // Town link: bring the map into view if it isn't (phones), then animate from the lake to the town.
    showTown(town) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // Going straight to another town: drop the current route without rolling it back first.
      if (this.$refs.map) this.$refs.map.clearTour();
      this.selectedId = null;
      this.announcement = `Map moved to ${town.name}, ${town.drive} from Stoneham.${town.guide ? " Choose its pin for more about the town." : ""}`;
      const stage = this.$el.querySelector(".explore-map__stage");
      const rect = stage.getBoundingClientRect();
      const header = document.querySelector(".site-header");
      const top = header ? header.getBoundingClientRect().bottom : 0;
      const visible = rect.top >= top - 1 && rect.bottom <= window.innerHeight + 1;
      if (!visible) stage.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "end" });
      setTimeout(() => this.$refs.map.tour(this.config.start, town), visible || reduce ? 0 : 500);
    },
    choose(id) {
      if (this.$refs.map) this.$refs.map.clearTour();
      this.active = this.active === id ? null : id;
      this.selectedId = null;
      // Keep the choice in the address (?category=...) so it can be shared. history.replaceState
      // instead of the router, which would scroll the page back to the top.
      const url = new URL(window.location.href);
      if (this.active) url.searchParams.set("category", this.active);
      else url.searchParams.delete("category");
      url.searchParams.delete("place");
      url.searchParams.delete("view");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    },
    labelFor(id) {
      const cat = categories.find((c) => c.id === id);
      return cat ? cat.label : id;
    },
  },
};
</script>

<style>
/* Desktop: panel on the left, map filling the rest of the screen height on the right. */
.explore-map {
  --map-height: clamp(460px, calc(100vh - 250px), 860px);
  display: grid;
  grid-template-columns: minmax(300px, 360px) minmax(0, 1fr);
  grid-template-rows: auto auto auto 1fr;
  grid-template-areas:
    "intro   stage"
    "filters stage"
    "list    stage"
    "tips    stage";
  column-gap: 28px;
  align-items: start;
}
.explore-map__intro {
  grid-area: intro;
  margin: 0 0 18px;
  font: italic 400 18px/1.55 var(--font-serif);
  color: var(--ink-soft);
}
.explore-map__town {
  color: var(--green);
  font-weight: 700;
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}
.explore-map__town:hover {
  text-decoration-thickness: 2px;
}
.explore-map__filters-wrap {
  grid-area: filters;
}
.explore-map__heading {
  margin: 0 0 10px;
  font: 700 18px/1.3 var(--font-serif);
  color: var(--ink);
}
.explore-map__filters {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.explore-map__filter {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 46px;
  padding: 8px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  color: var(--ink);
  font: 500 15px/1.2 var(--font-sans);
  text-align: left;
  cursor: pointer;
}
.explore-map__filter .site-icon {
  color: var(--green);
}
.explore-map__filter:hover {
  border-color: var(--green);
  background: var(--green-tint);
}
.explore-map__filter[aria-pressed="true"] {
  border-color: var(--green);
  background: var(--green);
  color: #fff;
}
.explore-map__filter[aria-pressed="true"] .site-icon {
  color: #fff;
}
.explore-map__stage {
  grid-area: stage;
  position: sticky;
  top: 96px;
  height: var(--map-height);
}
.explore-map__list {
  grid-area: list;
  margin-top: 16px;
}
.explore-map__hint {
  margin: 0 0 8px;
  font-size: 15px;
  color: var(--ink-soft);
}
.explore-map__list ul {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.explore-map__place {
  display: inline-flex;
  align-items: center;
  padding: 6px 14px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: #fff;
  color: var(--green);
  font: 600 15px/1.3 var(--font-sans);
  text-align: left;
  cursor: pointer;
}
.explore-map__place:hover,
.explore-map__place[aria-pressed="true"] {
  border-color: var(--green);
  background: var(--green-tint);
}
.explore-map__tips {
  grid-area: tips;
  margin-top: 14px;
  font-size: 15px;
  color: var(--ink-soft);
}
.explore-map__tips summary {
  width: max-content;
  color: var(--green);
  font-weight: 600;
  cursor: pointer;
}
.explore-map__tips p {
  margin: 8px 0 0;
  line-height: 1.5;
}

/* Phones and narrow tablets: one column; categories become one scrollable row just above the map. */
@media (max-width: 900px) {
  .explore-map {
    --map-height: clamp(380px, 62vh, 620px);
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: none;
    grid-template-areas: "intro" "filters" "stage" "list" "tips";
  }
  .explore-map__intro {
    margin-bottom: 14px;
    font-size: 17px;
  }
  .explore-map__heading {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  .explore-map__filters {
    display: flex;
    gap: 8px;
    margin: 0 -16px 12px;
    padding: 2px 16px 6px;
    overflow-x: auto;
    scroll-snap-type: x proximity;
    scrollbar-width: none;
  }
  .explore-map__filters::-webkit-scrollbar {
    display: none;
  }
  .explore-map__filter {
    flex: 0 0 auto;
    min-height: 44px;
    padding: 8px 14px;
    border-radius: 999px;
    white-space: nowrap;
    scroll-snap-align: start;
  }
  .explore-map__stage {
    position: static;
  }
}
</style>
