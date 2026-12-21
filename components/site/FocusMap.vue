<template>
  <div class="focus-map">
    <LandmarkMap
      ref="map"
      :center="explore.center"
      :zoom="explore.zoom"
      :label="label"
      :places="places"
      :selected-id="selectedId"
      @select="selectedId = $event"
    >
      <MapPlaceCard
        v-if="selected"
        ref="card"
        :key="selected.id"
        :place="selected"
        :category-label="labelFor(selected.category)"
        @resize="$refs.map && $refs.map.refresh()"
        @enlarge="photo = $event"
      />
    </LandmarkMap>
    <p class="focus-map__more">
      <NuxtLink :to="exploreHref" class="focus-map__link">
        See everything on the Explore map
        <SiteIcon name="arrow-right" :size="18" :stroke-width="2" />
      </NuxtLink>
    </p>
    <PhotoViewer :photo="photo" @close="closePhoto" />
  </div>
</template>

<script>
// A topic page's map: only the pins for that topic's categories (utils/map-places.js), zoomed to
// fit them, with the place card on a pin. The full map with every category is on /explore.
import SiteIcon from "./SiteIcon.vue";
import LandmarkMap from "./LandmarkMap.vue";
import MapPlaceCard from "./MapPlaceCard.vue";
import PhotoViewer from "./PhotoViewer.vue";
import categories from "~/content/categories.json";
import pages from "~/content/pages.json";
import { placesFor } from "~/utils/map-places";

export default {
  name: "FocusMap",
  components: { SiteIcon, LandmarkMap, MapPlaceCard, PhotoViewer },
  props: {
    categories: { type: Array, required: true }, // content/categories.json ids
    label: { type: String, default: "Topographic map" },
  },
  data() {
    return { selectedId: null, photo: null };
  },
  computed: {
    explore() {
      return pages["/explore"].map;
    },
    places() {
      return placesFor(this.categories);
    },
    selected() {
      return this.places.find((p) => p.id === this.selectedId) || null;
    },
    // A single topic opens the Explore map on that category.
    exploreHref() {
      return this.categories.length === 1 ? `/explore?category=${this.categories[0]}` : "/explore";
    },
  },
  watch: {
    selectedId() {
      this.photo = null;
    },
  },
  methods: {
    labelFor(id) {
      const cat = categories.find((c) => c.id === id);
      return cat ? cat.label : id;
    },
    // Leave the card on the photo that was showing large.
    closePhoto(index) {
      this.photo = null;
      if (this.$refs.card && typeof index === "number") this.$refs.card.go(index);
    },
  },
};
</script>

<style>
.focus-map .landmark-map__canvas {
  height: clamp(380px, 58vh, 560px);
}
.focus-map__more {
  margin: 14px 0 0;
}
.focus-map__link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--green);
  font: 600 16px/1.3 var(--font-sans);
  text-decoration: none;
}
.focus-map__link:hover {
  text-decoration: underline;
}
</style>
