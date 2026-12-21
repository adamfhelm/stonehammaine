<template>
  <article :id="item.id" class="listing">
    <img v-if="item.photo" class="listing__image" :src="mediaUrl(item.photo)" :alt="item.photoAlt" width="800" height="800" loading="lazy" decoding="async" />
    <div class="listing__body">
      <p class="listing__category">{{ categoryLabel }}</p>
      <h3 class="listing__name">
        {{ item.name }}
        <SampleTag v-if="item.placeholder" />
      </h3>
      <p class="listing__text">{{ item.description }}</p>
      <ul class="listing__details">
        <li v-if="item.address">
          <SiteIcon name="map-pin" :size="18" />
          <NuxtLink v-if="mapLink" :to="mapLink">
            {{ item.address }}<span class="visually-hidden"> (see it on the Explore map)</span>
          </NuxtLink>
          <span v-else>{{ item.address }}</span>
        </li>
        <li v-if="item.phone">
          <SiteIcon name="phone" :size="18" />
          <a :href="'tel:' + item.phone.replace(/[^\d+]/g, '')">{{ item.phone }}</a>
        </li>
        <li v-if="item.detailsHref">
          <SiteIcon name="camera" :size="18" />
          <NuxtLink :to="item.detailsHref + '#' + item.id">Photos and details<span class="visually-hidden"> for {{ item.name }}</span></NuxtLink>
        </li>
        <li v-if="item.contact">
          <SiteIcon name="mail" :size="18" />
          <a :href="contactHref(item.name)">Contact<span class="visually-hidden"> {{ item.name }} by email</span></a>
        </li>
        <li v-if="item.website">
          <SiteIcon name="globe" :size="18" />
          <a :href="item.website" target="_blank" rel="noopener">
            Website<span class="visually-hidden"> for {{ item.name }} (opens in a new tab)</span>
          </a>
        </li>
      </ul>
      <p v-if="item.photoCredit" class="listing__credit">
        Photo: <a :href="item.photoCredit.source" target="_blank" rel="noopener">{{ item.photoCredit.author }}</a>,
        <a :href="item.photoCredit.licenseUrl" target="_blank" rel="noopener license">{{ item.photoCredit.license }}</a>
      </p>
    </div>
  </article>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import SampleTag from "./SampleTag.vue";
import { CATEGORY_LABELS, contactHref, mediaUrl } from "~/utils/content";
import { exploreHref } from "~/utils/explore-links";

export default {
  name: "ListingCard",
  components: { SiteIcon, SampleTag },
  props: { item: { type: Object, required: true } },
  computed: {
    // The listing's pin on the Explore map, if it has one.
    mapLink() {
      return exploreHref(this.item);
    },
    categoryLabel() {
      return CATEGORY_LABELS[this.item.category] || this.item.category;
    },
  },
  methods: { contactHref, mediaUrl },
};
</script>

<style>
.listing {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: #fff;
  border: 1px solid var(--line);
  scroll-margin-top: 100px;
}
.listing__image {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 10;
  object-fit: cover;
}
.listing__body {
  padding: 18px 20px 20px;
}
.listing__category {
  margin: 0 0 4px;
  font: 600 13px/1.2 var(--font-sans);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--green);
}
.listing__name {
  margin: 0 0 8px;
  font: 700 20px/1.3 var(--font-serif);
  color: var(--ink);
}
.listing__text {
  margin: 0 0 14px;
  font: 400 16px/1.5 var(--font-sans);
  color: var(--ink-soft);
}
.listing__credit {
  margin: 8px 0 0;
  font: 400 12px/1.4 var(--font-sans);
  color: var(--ink-soft);
}
.listing__credit a {
  color: inherit;
}
.listing__details {
  list-style: none;
  margin: 0;
  padding: 12px 0 0;
  border-top: 1px solid var(--line);
}
.listing__details li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 0 6px;
  font: 400 15px/1.4 var(--font-sans);
  color: var(--ink-soft);
}
.listing__details .site-icon {
  margin-top: 1px;
  color: var(--green);
}
.listing__details a {
  color: var(--green);
}
</style>
