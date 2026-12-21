<template>
  <article :id="item.id" class="featured" :aria-labelledby="item.id + '-name'">
    <div class="featured__top">
      <img
        class="featured__lead"
        :src="mediaUrl(lead.src)"
        :srcset="mediaSrcset(lead.srcset)"
        sizes="(max-width: 860px) 100vw, 760px"
        :alt="lead.alt"
        :width="lead.width"
        :height="lead.height"
      />
      <div class="featured__body">
        <h3 :id="item.id + '-name'" class="featured__name">{{ item.name }}</h3>
        <p class="featured__text">{{ item.description }}</p>
        <p v-if="item.address" class="featured__where">
          <SiteIcon name="map-pin" :size="18" />
          <span>{{ item.address }}</span>
          <NuxtLink v-if="mapLink" :to="mapLink">See it on the map</NuxtLink>
        </p>
        <a v-if="item.contact" :href="contactHref(item.name)" class="btn btn--primary btn--lg">
          <SiteIcon name="mail" :size="20" />
          Contact<span class="visually-hidden"> {{ item.name }} by email</span>
        </a>
      </div>
    </div>
    <ul class="featured__gallery" :aria-label="'Photos of ' + item.name">
      <li v-for="photo in gallery" :key="photo.src">
        <img
          :src="mediaUrl(photo.src)"
          :srcset="mediaSrcset(photo.srcset)"
          sizes="(max-width: 600px) 50vw, (max-width: 1320px) 33vw, 420px"
          :alt="photo.alt"
          :width="photo.width"
          :height="photo.height"
          loading="lazy"
          decoding="async"
        />
      </li>
    </ul>
  </article>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import { exploreHref } from "~/utils/explore-links";
import { contactHref, mediaSrcset, mediaUrl } from "~/utils/content";

export default {
  name: "FeaturedListing",
  components: { SiteIcon },
  props: { item: { type: Object, required: true } },
  computed: {
    // The listing's pin on the Explore map, if it has one.
    mapLink() {
      return exploreHref(this.item);
    },
    lead() {
      return this.item.photos[0];
    },
    gallery() {
      return this.item.photos.slice(1);
    },
  },
  methods: { contactHref, mediaSrcset, mediaUrl },
};
</script>

<style>
.featured {
  scroll-margin-top: 100px;
}
.featured img {
  display: block;
  width: 100%;
  height: auto;
}
.featured__top {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  background: #fff;
}
.featured__body {
  align-self: center;
  padding: 32px;
}
.featured__name {
  margin: 0 0 14px;
  font: 900 clamp(1.8rem, 3vw, 2.5rem) / 1.15 var(--font-serif);
  color: var(--ink);
}
.featured__text {
  margin: 0 0 26px;
  font: 400 18px/1.6 var(--font-sans);
  color: var(--ink-soft);
}
.featured__where {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin: -12px 0 26px;
  font: 500 16px/1.5 var(--font-sans);
  color: var(--ink);
}
.featured__where svg {
  flex: none;
}
.featured__gallery {
  columns: 3;
  column-gap: 16px;
  list-style: none;
  margin: 16px 0 0;
  padding: 0;
}
.featured__gallery li {
  margin: 0 0 16px;
  overflow: hidden;
  border-radius: 12px;
  break-inside: avoid;
}
@media (max-width: 860px) {
  .featured__top {
    grid-template-columns: 1fr;
  }
  .featured__body {
    padding: 22px 20px 26px;
  }
}
@media (max-width: 600px) {
  .featured__gallery {
    columns: 2;
    column-gap: 10px;
    margin-top: 10px;
  }
  .featured__gallery li {
    margin-bottom: 10px;
  }
}
</style>
