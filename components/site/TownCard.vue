<template>
  <article class="town-card" :aria-labelledby="'town-card-' + town.id">
    <button
      v-if="guide.photo"
      type="button"
      class="town-card__photo"
      :aria-label="'Enlarge photo: ' + guide.photoAlt"
      @click="enlarge($event)"
    >
      <img
        class="town-card__image"
        :src="mediaUrl(guide.photo)"
        :alt="guide.photoAlt"
        width="640"
        height="360"
        decoding="async"
        @load="$emit('resize')"
      />
      <span class="town-card__expand" aria-hidden="true"><SiteIcon name="expand" :size="18" :stroke-width="2" /></span>
    </button>
    <div class="town-card__body">
      <p class="town-card__eyebrow">Nearby town</p>
      <h3 :id="'town-card-' + town.id" class="town-card__name">{{ town.name }}</h3>
      <p class="town-card__drive">
        <SiteIcon name="clock" :size="16" />
        {{ capitalize(town.drive) }} from Stoneham
        <a class="town-card__go" :href="townDirections" target="_blank" rel="noopener">
          Get directions<span class="visually-hidden"> to {{ town.name }} (opens {{ apple ? "Apple" : "Google" }} Maps)</span>
        </a>
      </p>
      <p class="town-card__text">{{ guide.description }}</p>

      <h4 class="town-card__subhead">Don't miss</h4>
      <ul class="town-card__highlights">
        <li v-for="item in guide.highlights" :key="item.id" class="town-card__highlight">
          <img
            v-if="item.photo"
            class="town-card__thumb"
            :src="mediaUrl(item.photo)"
            :alt="item.photoAlt"
            width="128"
            height="128"
            loading="lazy"
            decoding="async"
            @load="$emit('resize')"
          />
          <span v-else class="town-card__thumb town-card__thumb--empty" aria-hidden="true">
            <SiteIcon name="map-pin" :size="22" />
          </span>
          <div>
            <p class="town-card__item-name">
              <a v-if="item.website" :href="item.website" target="_blank" rel="noopener">
                {{ item.name }}<span class="visually-hidden"> (website, opens in a new tab)</span>
              </a>
              <template v-else>{{ item.name }}</template>
            </p>
            <p class="town-card__item-text">{{ item.description }}</p>
            <a v-if="item.address" class="town-card__directions" :href="directions(item)" target="_blank" rel="noopener">
              {{ item.address }}<span class="visually-hidden"> (directions, opens {{ apple ? "Apple" : "Google" }} Maps)</span>
            </a>
          </div>
        </li>
      </ul>

      <p v-if="credits.length" class="town-card__credits">
        Photos:
        <template v-for="(c, i) in credits">
          <span :key="i">
            <a :href="c.source" target="_blank" rel="noopener">{{ c.subject }}</a>
            by {{ c.author }},
            <a :href="c.licenseUrl" target="_blank" rel="noopener license">{{ c.license }}</a><template v-if="i < credits.length - 1">; </template>
          </span>
        </template>
      </p>
    </div>
  </article>
</template>

<script>
// Card for a nearby town's map pin: photo, drive time, description and a "Don't miss" list.
// Content lives in content/towns.json under the town's `guide`. Photos from Wikimedia Commons
// need their credit (author, license, source link) shown, which `credit` on each photo provides.
import { directionsUrl, prefersAppleMaps } from "~/utils/directions";
import SiteIcon from "./SiteIcon.vue";
import { mediaUrl } from "~/utils/content";

export default {
  name: "TownCard",
  components: { SiteIcon },
  props: { town: { type: Object, required: true } },
  data() {
    return { apple: false };
  },
  mounted() {
    this.apple = prefersAppleMaps();
  },
  computed: {
    guide() {
      return this.town.guide;
    },
    // To the town itself: "Bethel, ME" finds the town center.
    townDirections() {
      return directionsUrl({ name: this.town.name, address: "ME" }, this.apple);
    },
    credits() {
      const town = this.guide.credit ? [{ ...this.guide.credit, subject: this.town.name }] : [];
      const items = this.guide.highlights.filter((h) => h.credit).map((h) => ({ ...h.credit, subject: h.name }));
      return [...town, ...items];
    },
  },
  methods: {
    mediaUrl,
    // The viewer lives outside the map (a fixed overlay can't escape Leaflet's transformed panes),
    // so hand the photo up to ExploreMap.
    enlarge(event) {
      this.$emit("enlarge", {
        src: mediaUrl(this.guide.photoLarge || this.guide.photo),
        alt: this.guide.photoAlt,
        caption: this.town.name,
        credit: this.guide.credit,
        returnTo: event.currentTarget,
      });
    },
    capitalize: (s) => s.charAt(0).toUpperCase() + s.slice(1),
    directions(item) {
      return directionsUrl(item, this.apple);
    },
  },
};
</script>

<style>
.town-card {
  width: 330px;
  max-width: 100%;
  /* Taller than most maps on a phone: the card scrolls inside the popup. */
  max-height: calc(var(--map-height, 600px) - 90px);
  overflow-y: auto;
  overscroll-behavior: contain;
  font-family: var(--font-sans);
}
.town-card .town-card__photo {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: zoom-in;
}
.town-card .town-card__photo:focus-visible {
  outline: 3px solid var(--gold, #b7791f);
  outline-offset: -3px;
}
.town-card .town-card__expand {
  position: absolute;
  right: 10px;
  bottom: 10px;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(10, 16, 12, 0.6);
  color: #fff;
  transition: background 0.15s;
}
.town-card .town-card__photo:hover .town-card__expand {
  background: rgba(10, 16, 12, 0.85);
}
.town-card .town-card__image {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}
.town-card .town-card__body {
  padding: 14px 16px 14px;
}
.town-card .town-card__eyebrow {
  margin: 0 0 2px;
  font: 600 12px/1.2 var(--font-sans);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--green);
}
.town-card .town-card__name {
  margin: 0 0 4px;
  font: 700 22px/1.2 var(--font-serif);
  color: var(--ink);
}
.town-card .town-card__drive {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0 0 8px;
  font: 600 14px/1.4 var(--font-sans);
  color: var(--ink);
}
.town-card .town-card__go {
  margin-left: auto;
  font-weight: 600;
  color: var(--green);
  white-space: nowrap;
}
.town-card .town-card__drive .site-icon {
  color: var(--green);
}
.town-card .town-card__text {
  margin: 0 0 12px;
  font: 400 14.5px/1.5 var(--font-sans);
  color: var(--ink-soft);
}
.town-card .town-card__subhead {
  margin: 0 0 8px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
  font: 700 15px/1.3 var(--font-serif);
  color: var(--ink);
}
.town-card .town-card__highlights {
  list-style: none;
  margin: 0;
  padding: 0;
}
.town-card .town-card__highlight {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  gap: 10px;
  margin: 0 0 12px;
}
.town-card .town-card__thumb {
  display: block;
  width: 64px;
  height: 64px;
  border-radius: 8px;
  object-fit: cover;
}
.town-card .town-card__thumb--empty {
  display: grid;
  place-items: center;
  background: var(--green-tint);
  color: var(--green);
}
.town-card .town-card__item-name {
  margin: 0 0 2px;
  font: 700 14.5px/1.3 var(--font-sans);
  color: var(--ink);
}
.town-card .town-card__item-name a {
  color: var(--green);
}
.town-card .town-card__item-text {
  margin: 0 0 2px;
  font: 400 13.5px/1.4 var(--font-sans);
  color: var(--ink-soft);
}
.town-card .town-card__directions {
  font: 400 13px/1.4 var(--font-sans);
  color: var(--green);
}
.town-card .town-card__credits {
  margin: 4px 0 0;
  padding-top: 8px;
  border-top: 1px solid var(--line);
  font: 400 11.5px/1.45 var(--font-sans);
  color: var(--ink-soft);
}
.town-card .town-card__credits a {
  color: var(--ink-soft);
}
</style>
