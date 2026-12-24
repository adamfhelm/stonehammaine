<template>
  <!-- The site's three pillars (content/features.json): short, wide photo cards, each one link.
       The name and line sit on a dark gradient at the left, so they stay readable on any photo;
       `position` picks the part of the photo kept in view. -->
  <section class="features" aria-label="Three ways to spend your time">
    <ul class="features__grid">
      <li v-for="card in cards" :key="card.title">
        <!-- A card without an href (a pillar still to come) is shown, but isn't a link. -->
        <component :is="card.href ? 'NuxtLink' : 'div'" :to="card.href || null" class="feature-card" :class="{ 'feature-card--soon': !card.href }">
          <img
            class="feature-card__image"
            :src="mediaUrl(card.image)"
            :alt="card.imageAlt"
            :style="card.position ? { objectPosition: card.position } : null"
            width="900"
            height="375"
            loading="lazy"
            decoding="async"
          />
          <span class="feature-card__text">
            <span class="feature-card__title">{{ card.title }}</span>
            <span v-if="card.tagline" class="feature-card__tagline">{{ card.tagline }}</span>
          </span>
          <span v-if="card.href" class="feature-card__arrow" aria-hidden="true">
            <SiteIcon name="arrow-right" :size="18" :stroke-width="2.25" />
          </span>
        </component>
        <p v-if="card.description" class="feature-card__description">{{ card.description }}</p>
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
  padding: 32px 28px 0;
}
.features__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
  list-style: none;
  margin: 0;
  padding: 0;
}
/* The whole card is the link: one large target, with the text inside it. */
.feature-card {
  position: relative;
  display: flex;
  align-items: flex-end;
  /* Short and wide: a third of the old 4:5 cards' height. With the width set, min-height
     only ever adds height (it can't push the card wider than its column). */
  width: 100%;
  aspect-ratio: 2 / 1;
  min-height: 132px;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--charcoal);
  color: #fff;
  text-decoration: none;
  box-shadow: 0 2px 6px rgba(40, 45, 41, 0.1), 0 8px 20px rgba(40, 45, 41, 0.1);
  isolation: isolate;
  transition: box-shadow 0.25s ease, transform 0.25s ease;
}
.feature-card__image {
  position: absolute;
  inset: 0;
  z-index: -2;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.6s ease;
}
/* Darker at the bottom left, where the text is: white text there stays above 4.5:1 contrast
   whatever the photo, while the rest of the photo shows through. */
.feature-card::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  background:
    linear-gradient(to top, rgba(28, 32, 29, 0.78) 0%, rgba(28, 32, 29, 0.35) 55%, rgba(28, 32, 29, 0.08) 100%),
    linear-gradient(to right, rgba(28, 32, 29, 0.45) 0%, rgba(28, 32, 29, 0) 70%);
}
.feature-card__text {
  display: grid;
  gap: 4px;
  padding: 16px 60px 16px 20px;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
}
.feature-card__title {
  font: 600 clamp(1.05rem, 1.2vw, 1.3rem) / 1.15 var(--font-display);
  letter-spacing: 0.09em;
  text-transform: uppercase;
}
.feature-card__tagline {
  font: italic 400 clamp(1rem, 1.2vw, 1.12rem) / 1.35 var(--font-display);
  color: rgba(255, 255, 255, 0.92);
}
/* The arrow says "this goes somewhere"; a solid disc keeps it visible on light photos. */
.feature-card__arrow {
  position: absolute;
  right: 16px;
  bottom: 16px;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.94);
  color: var(--forest);
  transition: transform 0.25s ease, background-color 0.25s ease, color 0.25s ease;
}
/* Not a link yet: no lift, zoom or arrow, so it doesn't look clickable. Its shade covers only
   the strip under the text, so the photo stays bright. */
.feature-card--soon::before {
  background: linear-gradient(to top, rgba(28, 32, 29, 0.82) 0%, rgba(28, 32, 29, 0.5) 34%, rgba(28, 32, 29, 0) 62%);
}
.feature-card--soon .feature-card__text {
  padding-right: 22px;
}
.feature-card--soon .feature-card__tagline {
  justify-self: start;
  margin-top: 4px;
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  font: 600 0.8rem/1.5 var(--font-sans);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  text-shadow: none;
}
a.feature-card:hover,
a.feature-card:focus-visible {
  transform: translateY(-2px);
  box-shadow: 0 4px 10px rgba(40, 45, 41, 0.14), 0 14px 30px rgba(40, 45, 41, 0.16);
}
a.feature-card:hover .feature-card__image,
a.feature-card:focus-visible .feature-card__image {
  transform: scale(1.04);
}
.feature-card:hover .feature-card__arrow,
.feature-card:focus-visible .feature-card__arrow {
  transform: translateX(3px);
  background: var(--brass-light);
}
.feature-card:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 3px;
}
.feature-card__description {
  margin: 10px 2px 0;
  font: 400 1rem/1.45 var(--font-sans);
  color: var(--ink-soft);
}
@media (prefers-reduced-motion: reduce) {
  .feature-card,
  .feature-card__image,
  .feature-card__arrow {
    transition: none;
  }
  .feature-card:hover,
  .feature-card:focus-visible,
  .feature-card:hover .feature-card__image,
  .feature-card:focus-visible .feature-card__image,
  .feature-card:hover .feature-card__arrow,
  .feature-card:focus-visible .feature-card__arrow {
    transform: none;
  }
}
@media (max-width: 1100px) {
  .features__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .feature-card {
    aspect-ratio: 3 / 1;
  }
}
@media (max-width: 640px) {
  .features__grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  /* One column: wide and short, like a banner, so all four fit on a phone screen. */
  .feature-card {
    aspect-ratio: 4 / 1;
    min-height: 104px;
  }
}
@media (max-width: 600px) {
  .features {
    padding: 20px 16px 0;
  }
  .feature-card__text {
    padding: 14px 60px 14px 18px;
  }
  /* Centered beside the text on a phone (by margin, so the hover nudge can still use transform). */
  .feature-card__arrow {
    right: 14px;
    bottom: auto;
    top: 50%;
    margin-top: -18px;
  }
}
</style>
