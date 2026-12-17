<template>
  <section class="hero" aria-labelledby="hero-title">
    <img
      class="hero__image"
      :src="mediaUrl(hero.image)"
      :srcset="mediaSrcset(hero.imageSrcset)"
      :sizes="hero.imageSrcset ? '100vw' : undefined"
      :alt="hero.imageAlt"
      :width="hero.imageWidth || 1600"
      :height="hero.imageHeight || 720"
      fetchpriority="high"
      decoding="async"
    />
    <div class="hero__shade" aria-hidden="true" />
    <HeroWeather />
    <div class="hero__content">
      <h1 id="hero-title" class="hero__title">
        <span v-for="line in hero.titleLines" :key="line">{{ line }}</span>
      </h1>
      <p class="hero__subtitle">{{ hero.subtitle }}</p>
      <div class="hero__actions">
        <NuxtLink :to="hero.primaryCta.href" class="btn btn--primary btn--lg">
          {{ hero.primaryCta.label }}
          <SiteIcon name="arrow-right" :size="20" :stroke-width="2.25" />
        </NuxtLink>
        <button type="button" class="btn btn--ghost btn--lg" aria-haspopup="dialog" @click="$emit('play')">
          <SiteIcon name="play" :size="18" />
          {{ hero.videoCta }}
        </button>
      </div>
    </div>
  </section>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import HeroWeather from "./HeroWeather.vue";
import { mediaUrl, mediaSrcset } from "~/utils/content";

export default {
  name: "HomeHero",
  components: { SiteIcon, HeroWeather },
  props: { hero: { type: Object, required: true } },
  methods: { mediaUrl, mediaSrcset },
};
</script>

<style>
.hero {
  position: relative;
  display: flex;
  align-items: center;
  min-height: clamp(480px, 40vw, 620px);
  overflow: hidden;
  background: #3b4a3f;
}
.hero__image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 42%;
}
.hero__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(12, 20, 15, 0.78) 0%, rgba(12, 20, 15, 0.55) 32%, rgba(12, 20, 15, 0.1) 62%, rgba(12, 20, 15, 0) 80%),
    linear-gradient(0deg, rgba(12, 20, 15, 0.35) 0%, rgba(12, 20, 15, 0) 35%);
}
.hero__content {
  position: relative;
  width: 100%;
  max-width: var(--max-wide);
  margin: 0 auto;
  padding: 64px 56px 72px;
  color: #fff;
}
.hero__title {
  margin: 0;
  font: 900 clamp(2.6rem, 5.4vw, 4.6rem) / 1.06 var(--font-serif);
  letter-spacing: -0.01em;
  text-shadow: 0 2px 18px rgba(0, 0, 0, 0.35);
}
.hero__title span {
  display: block;
}
.hero__subtitle {
  max-width: 34ch;
  margin: 22px 0 34px;
  font: italic 400 clamp(1.15rem, 1.9vw, 1.6rem) / 1.45 var(--font-serif);
  text-shadow: 0 1px 10px rgba(0, 0, 0, 0.4);
}
.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}
@media (max-width: 720px) {
  .hero {
    align-items: flex-end;
    min-height: 560px;
  }
  .hero__image {
    object-position: 78% 50%;
  }
  .hero__shade {
    background: linear-gradient(0deg, rgba(12, 20, 15, 0.85) 0%, rgba(12, 20, 15, 0.6) 50%, rgba(12, 20, 15, 0.15) 100%);
  }
  .hero__content {
    padding: 40px 20px 36px;
  }
}
</style>
