<template>
  <section class="promo" aria-labelledby="promo-title">
    <div class="promo__media">
      <img :src="mediaUrl(promo.image)" :alt="promo.imageAlt" width="800" height="600" loading="lazy" decoding="async" />
    </div>
    <div class="promo__body">
      <h2 id="promo-title" class="promo__title">{{ promo.title }}</h2>
      <p class="promo__text">{{ promo.body }}</p>
      <NuxtLink :to="promo.cta.href" class="btn btn--primary">
        {{ promo.cta.label }}
        <SiteIcon name="arrow-right" :size="18" :stroke-width="2.25" />
      </NuxtLink>
    </div>
  </section>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import { mediaUrl } from "~/utils/content";

export default {
  name: "PromoCard",
  components: { SiteIcon },
  props: { promo: { type: Object, required: true } },
  methods: { mediaUrl },
};
</script>

<style>
.promo {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--card);
  border: 1px solid var(--line);
}
.promo__media {
  min-height: 260px;
}
.promo__media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.promo__body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  padding: 28px 30px;
}
.promo__title {
  margin: 0 0 14px;
  font: 600 clamp(1.75rem, 2.6vw, 2.3rem) / 1.15 var(--font-display);
  letter-spacing: 0.04em;
  text-wrap: balance; /* "Outdoor Adventures / Year-Round", not a break at the hyphen */
  color: var(--ink);
}
.promo__text {
  margin: 0 0 22px;
  font: 400 17px/1.55 var(--font-sans);
  color: var(--ink-soft);
}
@media (max-width: 600px) {
  .promo {
    grid-template-columns: 1fr;
  }
  .promo__media {
    min-height: 0;
    aspect-ratio: 16 / 10;
  }
  .promo__body {
    padding: 22px 20px 26px;
  }
}
</style>
