<template>
  <!-- One business on its own page: photos, what it is, how to book or get in touch, and where it is.
       Nothing from other listings, so each place stands on its own. -->
  <article class="biz" :aria-labelledby="titleId">
    <!-- Photos: a large lead and up to four more (desktop); every photo opens the full-screen viewer. -->
    <div v-if="photos.length" class="biz__gallery" :class="'biz__gallery--' + Math.min(photos.length, 5)">
      <button
        v-for="(p, i) in photos.slice(0, 5)"
        :key="p.src"
        type="button"
        class="biz__photo"
        :class="{ 'biz__photo--lead': i === 0 }"
        :aria-label="`Enlarge photo ${i + 1} of ${photos.length}: ${p.alt}`"
        @click="enlarge(i, $event.currentTarget)"
      >
        <img
          :src="mediaUrl(p.src)"
          :srcset="mediaSrcset(p.srcset)"
          :sizes="i === 0 ? '(max-width: 860px) 100vw, 820px' : '(max-width: 860px) 50vw, 400px'"
          :alt="p.alt"
          :width="p.width || 1600"
          :height="p.height || 1200"
          :loading="i === 0 ? 'eager' : 'lazy'"
          :fetchpriority="i === 0 ? 'high' : undefined"
          decoding="async"
        />
      </button>
      <button v-if="photos.length > 1" type="button" class="biz__all-photos" @click="enlarge(0, $event.currentTarget)">
        <SiteIcon name="camera" :size="18" :stroke-width="2" />
        See all {{ photos.length }} photos
      </button>
    </div>

    <div class="biz__layout">
      <!-- The essentials: shown beside the write-up on wide screens, right under the photos on phones. -->
      <aside class="biz__card" :aria-label="`Contact and booking for ${item.name}`">
        <p class="biz__card-name">{{ item.name }}</p>
        <p v-if="town" class="biz__card-town">{{ town }}</p>
        <div class="biz__actions">
          <a v-if="item.contact" :href="contactHref(item.name)" class="btn btn--primary btn--lg biz__action">
            <SiteIcon name="mail" :size="20" />
            Contact {{ item.name }}
          </a>
          <a
            v-if="item.website"
            :href="item.website"
            target="_blank"
            rel="noopener"
            class="btn btn--lg biz__action"
            :class="item.contact ? 'btn--secondary' : 'btn--primary'"
          >
            <SiteIcon name="globe" :size="20" />
            Visit website<span class="visually-hidden"> of {{ item.name }} (opens in a new tab)</span>
          </a>
          <a v-if="item.phone" :href="'tel:' + item.phone.replace(/[^\d+]/g, '')" class="btn btn--secondary btn--lg biz__action">
            <SiteIcon name="phone" :size="20" />
            {{ item.phone }}
          </a>
        </div>
        <p v-if="!item.contact && !item.website && !item.phone" class="biz__card-note">Contact details coming soon.</p>
      </aside>

      <div class="biz__main">
        <section class="biz__section" :aria-labelledby="item.id + '-about'">
          <h2 :id="item.id + '-about'" class="biz__heading">About {{ item.name }}</h2>
          <p class="biz__text">{{ item.description }}</p>
        </section>

        <section v-if="item.video" class="biz__section" :aria-labelledby="item.id + '-video'">
          <h2 :id="item.id + '-video'" class="biz__heading">{{ item.video.title }}</h2>
          <figure class="biz__video" :class="{ 'biz__video--portrait': portraitVideo }">
            <video
              controls
              playsinline
              preload="none"
              :poster="mediaUrl(item.video.poster)"
              :width="item.video.width"
              :height="item.video.height"
              :aria-describedby="item.id + '-video-caption'"
            >
              <source :src="mediaUrl(item.video.src)" type="video/mp4" />
              <a :href="mediaUrl(item.video.src)">Download the video</a>
            </video>
            <figcaption :id="item.id + '-video-caption'">{{ item.video.caption }}</figcaption>
          </figure>
        </section>

        <section v-if="item.address" class="biz__section" :aria-labelledby="item.id + '-where'">
          <h2 :id="item.id + '-where'" class="biz__heading">Location</h2>
          <p class="biz__address">
            <SiteIcon name="map-pin" :size="18" />
            {{ item.address }}
          </p>
          <ul v-if="mapLink || directions" class="biz__links">
            <li v-if="mapLink">
              <NuxtLink :to="mapLink">See it on the Explore map</NuxtLink>
            </li>
            <li v-if="directions">
              <a :href="directions" target="_blank" rel="noopener">
                Get directions<span class="visually-hidden"> to {{ item.name }} (opens {{ apple ? "Apple" : "Google" }} Maps)</span>
              </a>
            </li>
          </ul>
        </section>

        <p v-if="item.photoCredit" class="biz__credit">
          Photo: <a :href="item.photoCredit.source" target="_blank" rel="noopener">{{ item.photoCredit.author }}</a>,
          <a :href="item.photoCredit.licenseUrl" target="_blank" rel="noopener license">{{ item.photoCredit.license }}</a>
        </p>
      </div>
    </div>

    <p class="biz__back">
      <NuxtLink :to="backTo.path">
        <SiteIcon name="arrow-right" :size="18" :stroke-width="2" class="biz__back-icon" />
        All {{ backTo.title.toLowerCase() }}
      </NuxtLink>
    </p>
  </article>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import { contactHref, mediaSrcset, mediaUrl } from "~/utils/content";
import { exploreHref } from "~/utils/explore-links";
import { directionsUrl, prefersAppleMaps } from "~/utils/directions";

export default {
  name: "BusinessDetail",
  components: { SiteIcon },
  props: {
    item: { type: Object, required: true },
    titleId: { type: String, required: true }, // the page's <h1>
    backTo: { type: Object, required: true }, // { path, title } of the listing page
  },
  data() {
    return { apple: false };
  },
  computed: {
    // Listings have either a set of photos or a single one.
    photos() {
      if (this.item.photos && this.item.photos.length) return this.item.photos;
      return this.item.photo ? [{ src: this.item.photo, alt: this.item.photoAlt, credit: this.item.photoCredit }] : [];
    },
    // "Pleasant Point Rd, Lovell, ME 04051" -> "Lovell, Maine"; "North end of Keewaydin Lake, Stoneham" -> "Stoneham, Maine".
    town() {
      const parts = (this.item.address || "").split(",").map((s) => s.trim());
      const i = parts.findIndex((s) => /^ME\b/.test(s));
      const name = i > 0 ? parts[i - 1] : parts[parts.length - 1];
      return name && !/^\d/.test(name) ? `${name}, Maine` : "";
    },
    portraitVideo() {
      const v = this.item.video;
      return v && v.height > v.width;
    },
    mapLink() {
      return exploreHref(this.item);
    },
    directions() {
      return this.item.coordinates || /^\d/.test(this.item.address || "") ? directionsUrl(this.item, this.apple) : null;
    },
  },
  mounted() {
    this.apple = prefersAppleMaps();
  },
  methods: {
    contactHref,
    mediaSrcset,
    mediaUrl,
    enlarge(i, returnTo) {
      this.$emit("enlarge", {
        photos: this.photos.map((p) => ({
          src: mediaUrl(p.srcset ? p.srcset[p.srcset.length - 1].src : p.src),
          alt: p.alt,
          credit: p.credit,
        })),
        index: i,
        caption: this.item.name,
        returnTo,
      });
    },
  },
};
</script>

<style>
.biz {
  padding: 28px 0 8px;
}

/* ---- photos ---- */
.biz__gallery {
  position: relative;
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 8px;
  height: clamp(320px, 42vw, 520px);
  overflow: hidden;
  border-radius: var(--radius-lg);
}
.biz__gallery--1 {
  grid-template-columns: 1fr;
}
.biz__gallery--2 {
  grid-template-columns: 2fr 1fr;
}
.biz__gallery--3 {
  grid-template-columns: 2fr 1fr;
}
.biz__gallery--4 {
  grid-template-columns: 2fr 1fr 1fr;
}
.biz__photo {
  position: relative;
  min-height: 0;
  padding: 0;
  border: 0;
  background: var(--card);
  cursor: zoom-in;
}
.biz__photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: filter 0.2s ease;
}
.biz__photo:hover img {
  filter: brightness(0.92);
}
.biz__photo:focus-visible {
  outline: 3px solid var(--gold, #b7791f);
  outline-offset: -3px;
}
.biz__photo--lead {
  grid-row: 1 / span 2;
}
.biz__gallery--2 .biz__photo:not(.biz__photo--lead) {
  grid-row: 1 / span 2;
}
.biz__gallery--4 .biz__photo:nth-child(4) {
  grid-column: 2 / span 2;
}
.biz__all-photos {
  position: absolute;
  right: 14px;
  bottom: 14px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 14px;
  border: 1px solid rgba(31, 36, 33, 0.18);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.94);
  color: var(--ink);
  font: 600 15px/1 var(--font-sans);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
  cursor: pointer;
}
.biz__all-photos:hover {
  background: #fff;
}

/* ---- layout ---- */
.biz__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  grid-template-areas: "main card";
  gap: 48px;
  align-items: start;
  margin-top: 36px;
}
.biz__main {
  grid-area: main;
}
.biz__card {
  grid-area: card;
  position: sticky;
  top: 100px;
  padding: 24px;
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  background: #fff;
  box-shadow: 0 10px 30px rgba(20, 28, 22, 0.08);
}
.biz__card-name {
  margin: 0;
  font: 700 22px/1.25 var(--font-serif);
  color: var(--ink);
}
.biz__card-town {
  margin: 4px 0 0;
  font: 500 15px/1.4 var(--font-sans);
  color: var(--ink-soft);
}
.biz__actions {
  display: grid;
  gap: 10px;
  margin-top: 18px;
}
.biz__action {
  justify-content: center;
  width: 100%;
}
.biz .btn--secondary {
  border: 1.5px solid var(--green);
  background: #fff;
  color: var(--green);
}
.biz .btn--secondary:hover {
  background: var(--green-tint);
}
.biz__card-note {
  margin: 14px 0 0;
  font-size: 15px;
  color: var(--ink-soft);
}

/* ---- write-up ---- */
.biz__section + .biz__section {
  margin-top: 36px;
  padding-top: 32px;
  border-top: 1px solid var(--line);
}
.biz__heading {
  margin: 0 0 14px;
  font: 700 clamp(1.35rem, 2.2vw, 1.65rem) / 1.25 var(--font-serif);
  color: var(--ink);
}
.biz__text {
  max-width: 64ch;
  margin: 0;
  font: 400 18px/1.65 var(--font-sans);
  color: var(--ink-soft);
}
.biz__video {
  margin: 0;
}
.biz__video video {
  display: block;
  width: 100%;
  height: auto;
  border-radius: var(--radius-lg);
  background: #111;
}
.biz__video--portrait video {
  width: min(100%, 360px);
}
.biz__video figcaption {
  margin-top: 10px;
  font-size: 15px;
  color: var(--ink-soft);
}
.biz__address {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 0 10px;
  font: 500 17px/1.5 var(--font-sans);
  color: var(--ink);
}
.biz__address .site-icon {
  flex: none;
  margin-top: 4px;
  color: var(--green);
}
.biz__links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  margin: 0;
  padding: 0 0 0 26px;
  list-style: none;
}
.biz__links a {
  font: 600 16px/1.5 var(--font-sans);
  color: var(--green);
}
.biz__credit {
  margin: 28px 0 0;
  font-size: 13px;
  color: var(--ink-soft);
}
.biz__credit a {
  color: var(--ink-soft);
}
.biz__back {
  margin: 48px 0 0;
  padding-top: 24px;
  border-top: 1px solid var(--line);
}
.biz__back a {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font: 600 16px/1.4 var(--font-sans);
  color: var(--green);
}
.biz__back-icon {
  transform: rotate(180deg);
}

/* ---- tablets and phones ---- */
@media (max-width: 900px) {
  .biz__layout {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: "card" "main";
    gap: 32px;
    margin-top: 20px;
  }
  .biz__card {
    position: static;
    box-shadow: none;
  }
}
@media (max-width: 700px) {
  .biz {
    padding-top: 0;
  }
  /* Phones: the lead photo edge to edge; the rest are a tap on "See all photos" away. */
  .biz__gallery {
    display: block;
    height: auto;
    margin: 0 -28px;
    border-radius: 0;
  }
  .biz__photo:not(.biz__photo--lead) {
    display: none;
  }
  .biz__photo--lead img {
    height: auto;
    aspect-ratio: 4 / 3;
  }
  .biz__all-photos {
    right: 12px;
    bottom: 12px;
    font-size: 14px;
  }
  .biz__card {
    padding: 20px;
  }
}
@media (max-width: 600px) {
  .biz__gallery {
    margin: 0 -16px;
  }
  .biz__text {
    font-size: 17px;
  }
  .biz__video--portrait video {
    width: min(100%, 300px);
  }
}
</style>
