<template>
  <!-- The site's three pillars (content/features.json): a photo card with the pillar's name and line, and a sentence below. -->
  <section class="features" aria-label="Three ways to spend your time">
    <ul class="features__grid">
      <li v-for="card in cards" :key="card.href">
        <NuxtLink :to="card.href" class="feature-card">
          <span class="feature-card__frame">
            <img
              class="feature-card__image"
              :src="mediaUrl(card.image)"
              :alt="card.imageAlt"
              width="800"
              height="800"
              loading="lazy"
              decoding="async"
            />
            <span class="feature-card__panel">
              <span class="feature-card__title">{{ card.title }}</span>
              <span v-if="card.tagline" class="feature-card__tagline">{{ card.tagline }}</span>
            </span>
            <SiteIcon name="circle-arrow-right" :size="34" :stroke-width="1.5" class="feature-card__arrow" />
          </span>
          <span v-if="card.description" class="feature-card__description">{{ card.description }}</span>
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
  padding: 36px 28px 0;
}
.features__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.feature-card {
  display: grid;
  gap: 14px;
  color: var(--ink);
  text-decoration: none;
}
.feature-card__frame {
  position: relative;
  display: block;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--charcoal);
  color: #fff;
  box-shadow: 0 6px 18px rgba(40, 45, 41, 0.14);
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
  transform: scale(1.05);
}
/* A frosted charcoal panel keeps the name readable on any photo. */
.feature-card__panel {
  position: absolute;
  left: 6%;
  right: 6%;
  top: 34%;
  display: grid;
  gap: 10px;
  padding: 22px 22px 24px;
  border-radius: 12px;
  background: rgba(40, 45, 41, 0.62);
  backdrop-filter: blur(3px);
}
.feature-card__title {
  /* The display serif in widely spaced capitals, as the pillar cards have always been. */
  font: 600 clamp(1.3rem, 1.85vw, 1.7rem) / 1.15 var(--font-display);
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.feature-card__tagline {
  font: var(--type-lead);
  color: rgba(255, 255, 255, 0.94);
}
.feature-card__arrow {
  position: absolute;
  right: 18px;
  bottom: 18px;
  color: #fff;
  filter: drop-shadow(0 1px 6px rgba(0, 0, 0, 0.45));
  transition: transform 0.2s ease;
}
.feature-card:hover .feature-card__arrow {
  transform: translateX(3px);
}
.feature-card__description {
  font-size: 1.1rem;
  line-height: 1.45;
  color: var(--ink-soft);
}
.feature-card:hover .feature-card__description {
  color: var(--green);
}
@media (max-width: 900px) {
  .features__grid {
    grid-template-columns: 1fr;
    gap: 28px;
  }
  .feature-card__frame {
    aspect-ratio: 4 / 3;
  }
  .feature-card__panel {
    top: auto;
    bottom: 6%;
    right: 72px;
  }
}
@media (max-width: 600px) {
  .features {
    padding: 24px 16px 0;
  }
  .feature-card__panel {
    left: 12px;
    right: 64px;
    bottom: 12px;
    padding: 16px 18px 18px;
    gap: 6px;
  }
}
</style>
