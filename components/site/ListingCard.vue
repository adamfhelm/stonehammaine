<template>
  <!-- A business with its own page: the whole card opens it (the name is the link; its ::after covers
       the card), and its contact details live on that page. Others list their details here. -->
  <article :id="item.id" class="listing" :class="{ 'listing--linked': detailPath }">
    <img v-if="item.photo" class="listing__image" :src="mediaUrl(item.photo)" :alt="item.photoAlt" width="800" height="800" loading="lazy" decoding="async" />
    <div class="listing__body">
      <p class="listing__category">{{ categoryLabel }}</p>
      <h3 class="listing__name">
        <NuxtLink v-if="detailPath" :to="detailPath" class="listing__link">{{ item.name }}</NuxtLink>
        <template v-else>{{ item.name }}</template>
        <SampleTag v-if="item.placeholder" />
      </h3>
      <p class="listing__text">{{ item.description }}</p>
      <ul v-if="item.details && item.details.length" class="listing__facts">
        <li v-for="(line, i) in item.details" :key="i">{{ line }}</li>
      </ul>
      <p v-if="detailPath" class="listing__more" aria-hidden="true">
        View details
        <SiteIcon name="arrow-right" :size="18" :stroke-width="2.25" />
      </p>
      <ul v-else class="listing__details">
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
        <li v-if="item.contact">
          <SiteIcon name="mail" :size="18" />
          <a :href="contactHref(item.name)">Contact<span class="visually-hidden"> {{ item.name }} by email</span></a>
        </li>
        <li v-if="item.website">
          <SiteIcon name="globe" :size="18" />
          <a :href="item.website" target="_blank" rel="noopener">
            {{ item.websiteLabel || "Website" }}<span class="visually-hidden"> for {{ item.name }} (opens in a new tab)</span>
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
import { CATEGORY_LABELS, businessPath, contactHref, mediaUrl } from "~/utils/content";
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
    // Its own page (lodging), if it has one.
    detailPath() {
      return businessPath(this.item);
    },
    categoryLabel() {
      return this.item.kindLabel || CATEGORY_LABELS[this.item.category] || this.item.category;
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
.listing__facts {
  margin: 0 0 14px;
  padding-left: 1.15em;
  font: 400 15px/1.5 var(--font-sans);
  color: var(--ink-soft);
}
.listing__facts li + li {
  margin-top: 5px;
}
.listing__facts li::marker {
  color: var(--green);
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
/* Cards that open a page of their own. */
.listing--linked {
  position: relative;
  transition: box-shadow 0.2s ease, transform 0.2s ease;
}
.listing--linked:hover {
  box-shadow: 0 12px 30px rgba(20, 28, 22, 0.12);
  transform: translateY(-2px);
}
.listing--linked:focus-within {
  outline: 3px solid var(--gold, #b7791f);
  outline-offset: 2px;
}
.listing__link {
  color: inherit;
  text-decoration: none;
}
.listing__link:focus {
  outline: none;
}
.listing__link::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 1;
}
.listing--linked .listing__body {
  display: flex;
  flex: 1;
  flex-direction: column;
}
.listing--linked .listing__text {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.listing__more {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: auto 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  font: 600 16px/1.4 var(--font-sans);
  color: var(--green);
}
.listing--linked:hover .listing__more .site-icon {
  transform: translateX(3px);
}
.listing__more .site-icon {
  transition: transform 0.2s ease;
}
.listing--linked .listing__credit {
  position: relative;
  z-index: 2;
  margin: 0 0 12px;
}
/* Keep "View details" along the bottom even when a card has a photo credit. */
.listing--linked .listing__more {
  order: 1;
}
@media (prefers-reduced-motion: reduce) {
  .listing--linked,
  .listing__more .site-icon {
    transition: none;
  }
  .listing--linked:hover {
    transform: none;
  }
}
</style>
