<template>
  <article class="map-card" :aria-labelledby="'map-card-' + place.id">
    <!-- Several photos: a strip you swipe (or step with the arrows); tap a photo to see it large. -->
    <div v-if="photos.length" class="map-card__gallery">
      <div
        ref="track"
        class="map-card__track"
        tabindex="0"
        role="group"
        :aria-label="photos.length > 1 ? `Photos of ${place.name}, ${index + 1} of ${photos.length}. Use the arrow keys to move.` : `Photo of ${place.name}`"
        @scroll.passive="onScroll"
        @keydown.left.prevent="go(index - 1)"
        @keydown.right.prevent="go(index + 1)"
      >
        <button
          v-for="(p, i) in photos"
          :key="p.name"
          type="button"
          class="map-card__slide"
          :tabindex="i === index ? 0 : -1"
          :aria-label="'Enlarge photo: ' + p.alt"
          @click="enlarge(i, $event.currentTarget)"
        >
          <img
            :src="mediaUrl(p.src)"
            :alt="p.alt"
            :style="p.position ? { objectPosition: p.position } : null"
            width="640"
            height="480"
            :loading="i === 0 ? 'eager' : 'lazy'"
            decoding="async"
            @load="i === 0 && $emit('resize')"
          />
        </button>
      </div>
      <template v-if="photos.length > 1">
        <button type="button" class="map-card__step map-card__step--prev" :disabled="index === 0" aria-label="Previous photo" @click="go(index - 1)">
          <SiteIcon name="chevron-right" :size="20" :stroke-width="2.5" />
        </button>
        <button type="button" class="map-card__step map-card__step--next" :disabled="index === photos.length - 1" aria-label="Next photo" @click="go(index + 1)">
          <SiteIcon name="chevron-right" :size="20" :stroke-width="2.5" />
        </button>
        <span class="map-card__count" aria-hidden="true">{{ index + 1 }} / {{ photos.length }}</span>
      </template>
    </div>
    <img
      v-else-if="place.photo"
      class="map-card__image"
      :src="mediaUrl(place.photo)"
      :alt="place.photoAlt"
      width="560"
      height="315"
      decoding="async"
      @load="$emit('resize')"
    />
    <div class="map-card__body">
      <p class="map-card__category">{{ categoryLabel }}</p>
      <h3 :id="'map-card-' + place.id" class="map-card__name">
        {{ place.name }}
        <SampleTag v-if="place.placeholder" />
      </h3>
      <p v-if="place.event" class="map-card__when">
        <SiteIcon name="calendar" :size="16" />
        {{ longDate(place.event.date) }}<template v-if="place.event.time"> • {{ place.event.time }}</template>
      </p>
      <p class="map-card__text">{{ place.description }}</p>
      <ul v-if="place.details && place.details.length" class="map-card__facts">
        <li v-for="(line, i) in place.details" :key="i">{{ line }}</li>
      </ul>
      <ul v-if="place.address || place.href || place.website || directions" class="map-card__details">
        <li v-if="place.address">
          <SiteIcon name="map-pin" :size="16" />
          <span>{{ place.address }}</span>
        </li>
        <li v-if="directions">
          <SiteIcon name="navigation" :size="16" />
          <span>
            <a :href="directions" target="_blank" rel="noopener">Get directions<span class="visually-hidden"> to {{ place.name }} (opens {{ apple ? "Apple" : "Google" }} Maps)</span></a>
            <small v-if="place.category === 'hiking' && !place.address" class="map-card__note">
              Leads to the nearest road. Check the trailhead before you go.
            </small>
          </span>
        </li>
        <li v-if="place.phone">
          <SiteIcon name="phone" :size="16" />
          <a :href="'tel:+1' + place.phone.replace(/\D/g, '')">{{ place.phone }}</a>
        </li>
        <li v-if="place.website">
          <SiteIcon name="globe" :size="16" />
          <a :href="place.website" target="_blank" rel="noopener">{{ place.websiteLabel || "Visit website" }}<span class="visually-hidden"> for {{ place.name }} (opens in a new tab)</span></a>
        </li>
        <li v-if="place.href">
          <SiteIcon name="arrow-right" :size="16" />
          <NuxtLink :to="place.href">More details<span class="visually-hidden"> about {{ place.name }}</span></NuxtLink>
        </li>
      </ul>
      <p v-if="place.note" class="map-card__source">{{ place.note }}</p>
      <p v-if="credits.length" class="map-card__credits">
        Photos:
        <template v-for="(c, i) in credits">
          <span :key="i"><a :href="c.source" target="_blank" rel="noopener">{{ c.author }}</a>,
            <a :href="c.licenseUrl" target="_blank" rel="noopener license">{{ c.license }}</a><template v-if="i < credits.length - 1">; </template></span>
        </template>
      </p>
    </div>
  </article>
</template>

<script>
// The card shown when a map pin is chosen. Same structure as ListingCard, sized for a map popup.
import SiteIcon from "./SiteIcon.vue";
import SampleTag from "./SampleTag.vue";
import { mediaUrl } from "~/utils/content";
import { longDate } from "~/utils/events";
import { directionsUrl, prefersAppleMaps } from "~/utils/directions";

export default {
  name: "MapPlaceCard",
  components: { SiteIcon, SampleTag },
  props: {
    place: { type: Object, required: true },
    categoryLabel: { type: String, default: "" },
  },
  data() {
    return { index: 0, apple: false };
  },
  computed: {
    photos() {
      return this.place.photos || [];
    },
    // Not for sample places: their addresses aren't real.
    directions() {
      return this.place.placeholder ? null : directionsUrl(this.place, this.apple);
    },
    // Licensed photos need their credit shown: one line per author and license (linked to the first photo's page).
    credits() {
      const seen = new Map();
      for (const p of this.photos) {
        if (p.credit && !seen.has(p.credit.author + p.credit.license)) seen.set(p.credit.author + p.credit.license, p.credit);
      }
      return [...seen.values()];
    },
  },
  mounted() {
    this.apple = prefersAppleMaps();
  },
  methods: {
    mediaUrl,
    longDate,
    go(i) {
      const track = this.$refs.track;
      if (!track || i < 0 || i >= this.photos.length) return;
      track.scrollTo({ left: i * track.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      this.index = i;
    },
    // Keep the counter in step with swipes.
    onScroll() {
      const track = this.$refs.track;
      this.index = Math.min(this.photos.length - 1, Math.max(0, Math.round(track.scrollLeft / track.clientWidth)));
    },
    // Show the whole set large, starting at photo i. Focus returns to returnTo (the gallery by default).
    enlarge(i = 0, returnTo = this.$refs.track) {
      if (!this.photos.length) return;
      this.$emit("enlarge", {
        photos: this.photos.map((p) => ({ src: mediaUrl(p.large || p.src), alt: p.alt, credit: p.credit })),
        index: i,
        caption: this.place.name,
        returnTo,
      });
    },
  },
};
</script>

<style>
.map-card {
  width: 280px;
  max-width: 100%;
  /* Never taller than the map: on a phone a long card scrolls inside the popup. */
  max-height: calc(var(--map-height, 600px) - 90px);
  overflow-y: auto;
  overscroll-behavior: contain;
  font-family: var(--font-sans);
}
.map-card .map-card__image {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}
.map-card .map-card__gallery {
  position: relative;
}
.map-card .map-card__track {
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  touch-action: pan-x pan-y;
}
.map-card .map-card__track::-webkit-scrollbar {
  display: none;
}
.map-card .map-card__track:focus-visible {
  outline: 3px solid var(--gold, #b7791f);
  outline-offset: -3px;
}
.map-card .map-card__slide {
  flex: 0 0 100%;
  padding: 0;
  border: 0;
  background: #e9e6df;
  scroll-snap-align: start;
  cursor: zoom-in;
}
.map-card .map-card__slide img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 4 / 3;
  object-fit: cover;
}
.map-card .map-card__step {
  position: absolute;
  top: 50%;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  margin-top: -17px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  color: var(--ink);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
  cursor: pointer;
}
.map-card .map-card__step--prev {
  left: 8px;
}
.map-card .map-card__step--prev .site-icon {
  transform: rotate(180deg);
}
.map-card .map-card__step--next {
  right: 8px;
}
.map-card .map-card__step:disabled {
  opacity: 0;
  pointer-events: none;
}
.map-card .map-card__count {
  position: absolute;
  right: 8px;
  bottom: 8px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(10, 16, 12, 0.65);
  color: #fff;
  font: 600 12px/1.5 var(--font-sans);
}
.map-card .map-card__body {
  padding: 12px 16px 14px;
}
.map-card .map-card__category {
  margin: 0 0 2px;
  font: 600 12px/1.2 var(--font-sans);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--green);
}
.map-card .map-card__name {
  margin: 0 0 6px;
  font: 700 18px/1.25 var(--font-serif);
  color: var(--ink);
}
.map-card .map-card__name .sample-tag {
  margin-left: 6px;
}
.map-card .map-card__when {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 6px;
  font: 600 14px/1.4 var(--font-sans);
  color: var(--ink);
}
.map-card .map-card__when .site-icon {
  color: var(--green);
}
.map-card .map-card__text {
  margin: 0 0 10px;
  font: 400 14.5px/1.45 var(--font-sans);
  color: var(--ink-soft);
}
.map-card .map-card__facts {
  margin: 0 0 10px;
  padding-left: 1.1em;
  font: 400 13.5px/1.45 var(--font-sans);
  color: var(--ink-soft);
}
.map-card .map-card__facts li + li {
  margin-top: 4px;
}
.map-card .map-card__source {
  margin: 8px 0 0;
  color: var(--ink-soft);
  font: italic 400 12.5px/1.4 var(--font-sans);
}
.map-card .map-card__details {
  list-style: none;
  margin: 0;
  padding: 8px 0 0;
  border-top: 1px solid var(--line);
}
.map-card .map-card__details li {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0 0 4px;
  font: 400 14px/1.4 var(--font-sans);
  color: var(--ink-soft);
}
.map-card .map-card__details .site-icon {
  margin-top: 2px;
  color: var(--green);
}
.map-card .map-card__details a {
  color: var(--green);
  font-weight: 600;
}
.map-card .map-card__note {
  display: block;
  font-size: 12.5px;
  line-height: 1.35;
}
.map-card .map-card__credits {
  margin: 8px 0 0;
  font: 400 11.5px/1.45 var(--font-sans);
  color: var(--ink-soft);
}
.map-card .map-card__credits a {
  color: var(--ink-soft);
}
@media (max-width: 600px) {
  .map-card {
    width: 250px;
  }
  .map-card .map-card__image {
    aspect-ratio: 2 / 1;
  }
  .map-card .map-card__slide img {
    aspect-ratio: 3 / 2;
  }
  .map-card .map-card__body {
    padding: 10px 14px 12px;
  }
}
</style>
