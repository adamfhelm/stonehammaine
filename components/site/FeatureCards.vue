<template>
  <section class="features" aria-label="Featured">
    <ul class="features__grid">
      <li v-for="card in cards" :key="card.href">
        <NuxtLink :to="card.href" class="feature-card">
          <img
            class="feature-card__image"
            :src="mediaUrl(card.image)"
            :alt="card.imageAlt"
            width="800"
            height="800"
            loading="lazy"
            decoding="async"
          />
          <span class="feature-card__shade" aria-hidden="true" />
          <span class="feature-card__title">
            <span v-for="line in card.lines" :key="line">{{ line }}</span>
          </span>
          <SiteIcon name="circle-arrow-right" :size="36" :stroke-width="1.5" class="feature-card__arrow" />
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import { mediaUrl } from "~/utils/content";

export default {
  name: "FeatureCards",
  components: { SiteIcon },
  props: { cards: { type: Array, required: true } },
  methods: { mediaUrl },
};
</script>

<style>
.features {
  max-width: var(--max-wide);
  margin: 0 auto;
  padding: 28px 28px 0;
}
.features__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.feature-card {
  position: relative;
  display: block;
  aspect-ratio: 1 / 0.95;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: #2c3a30;
  color: #fff;
  text-decoration: none;
  box-shadow: 0 6px 18px rgba(31, 36, 33, 0.12);
  isolation: isolate;
}
.feature-card__image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.5s ease;
}
.feature-card:hover .feature-card__image,
.feature-card:focus-visible .feature-card__image {
  transform: scale(1.06);
}
.feature-card__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(0deg, rgba(10, 16, 12, 0.85) 0%, rgba(10, 16, 12, 0.45) 35%, rgba(10, 16, 12, 0) 62%);
}
.feature-card__title {
  position: absolute;
  left: 24px;
  right: 72px;
  bottom: 24px;
  /* Upscale: the display serif in widely spaced capitals, like the hero's eyebrow. */
  font: 600 clamp(1.3rem, 1.85vw, 1.7rem) / 1.15 var(--font-display);
  letter-spacing: 0.14em;
  text-transform: uppercase;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.45);
}
.feature-card__title span {
  display: block;
}
.feature-card__arrow {
  position: absolute;
  right: 20px;
  bottom: 22px;
  transition: transform 0.2s ease;
}
.feature-card:hover .feature-card__arrow {
  transform: translateX(3px);
}
@media (max-width: 1024px) {
  .features__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .feature-card {
    aspect-ratio: 4 / 3;
  }
}
@media (max-width: 600px) {
  .features {
    padding: 20px 16px 0;
  }
  .features__grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .feature-card {
    aspect-ratio: 16 / 10;
  }
}
</style>
