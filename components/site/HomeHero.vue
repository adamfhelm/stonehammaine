<template>
  <!-- Home page hero: a slow crossfade between landscape photos (content/site.json hero.carousels: one set for spring to fall, one for winter),
       with the headline fixed on top so it never moves while the photos change.
       Carousel best practice: it holds while the pointer is on its controls, on keyboard focus or in a
       hidden tab, has a pause button,
       never auto-advances for people who ask for reduced motion, and can be swiped on phones. -->
  <section
    class="hero"
    aria-roledescription="carousel"
    aria-labelledby="hero-title"
    @focusin="focused = true"
    @focusout="focused = $el.contains($event.relatedTarget)"
    @touchstart.passive="touchStart"
    @touchend.passive="touchEnd"
  >
    <div class="hero__slides" :aria-live="running ? 'off' : 'polite'" :style="{ '--fade': fade + 'ms', '--kenburns': interval + fade + 'ms' }">
      <figure
        v-for="(slide, i) in slides"
        :key="slide.image"
        class="hero__slide"
        :class="{
          'is-active': i === index,
          'is-leaving': leaving.includes(i) && i !== index,
          'is-kenburns': motion && (i === index || leaving.includes(i)),
        }"
        role="group"
        aria-roledescription="slide"
        :aria-label="`${i + 1} of ${slides.length}`"
        :aria-hidden="i === index ? 'false' : 'true'"
        :style="{ '--pos': slide.position || '50% 50%', '--pos-mobile': slide.mobilePosition || slide.position || '50% 50%' }"
      >
        <!-- The first photo is in the page from the start; the others are added once it has loaded. -->
        <img
          v-if="i === 0 || ready"
          class="hero__image"
          :src="mediaUrl(slide.image)"
          :srcset="mediaSrcset(slide.srcset)"
          sizes="100vw"
          :alt="slide.alt"
          :width="slide.width"
          :height="slide.height"
          :fetchpriority="i === 0 ? 'high' : 'low'"
          decoding="async"
          @load="i === 0 && (ready = true)"
        />
        <figcaption v-if="slide.caption" class="hero__caption">{{ slide.caption }}</figcaption>
      </figure>
    </div>
    <div class="hero__shade" aria-hidden="true" />

    <div class="hero__content">
      <p v-if="hero.eyebrow" class="hero__eyebrow">{{ hero.eyebrow }}</p>
      <h1 id="hero-title" class="hero__title">{{ hero.title }}</h1>
      <p class="hero__subtitle">{{ hero.subtitle }}</p>
    </div>

    <!-- Hovering the controls (not the whole photo, where a resting mouse would stop the show for
         good) holds the current photo, so it doesn't change just as someone goes to click a bar. -->
    <div v-if="slides.length > 1" class="hero__controls" @mouseenter="hovering = true" @mouseleave="hovering = false">
      <button
        type="button"
        class="hero__pause"
        :aria-label="paused ? 'Play the slideshow' : 'Pause the slideshow'"
        @click="togglePlay"
      >
        <SiteIcon :name="paused ? 'play' : 'pause'" :size="14" :stroke-width="2.5" />
      </button>
      <div class="hero__dots" role="group" aria-label="Choose a photo">
        <button
          v-for="(slide, i) in slides"
          :key="slide.image"
          type="button"
          class="hero__dot"
          :class="{ 'is-active': i === index }"
          :aria-label="`Photo ${i + 1} of ${slides.length}${slide.caption ? ': ' + slide.caption : ''}`"
          :aria-current="i === index ? 'true' : undefined"
          @click="go(i)"
        >
          <span class="hero__dot-fill" :style="i === index && running ? { animationDuration: interval + 'ms' } : null" />
        </button>
      </div>
    </div>
  </section>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import { mediaUrl, mediaSrcset, heroCarousel } from "~/utils/content";

export default {
  name: "HomeHero",
  components: { SiteIcon },
  props: { hero: { type: Object, required: true } },
  data() {
    return {
      index: 0,
      // Photos that were showing a moment ago: they stay in place underneath (still zooming) while
      // the new one fades in on top, so the change never jolts or dips.
      leaving: [],
      ready: false,
      paused: false,
      hovering: false,
      focused: false,
      // Pressing Play resumes at once, even though the pointer and focus are still on the button.
      // Each is ignored only until it leaves: hovering the controls again, or focusing them again
      // later, pauses the slideshow as usual.
      ignoreHover: false,
      ignoreFocus: false,
      hidden: false,
      motion: false, // false until we know the visitor hasn't asked for reduced motion
      // Which season's slideshow: chosen by the month in Maine, and checked again in the browser.
      carouselId: heroCarousel(this.hero).id,
    };
  },
  computed: {
    carousel() {
      return (this.hero.carousels || []).find((c) => c.id === this.carouselId) || heroCarousel(this.hero);
    },
    slides() {
      return this.carousel.slides || [];
    },
    interval() {
      return this.hero.interval || 5000;
    },
    // Crossfade length, ms.
    fade() {
      return this.hero.fade || 1000;
    },
    // Advancing on its own right now?
    running() {
      const held = (this.hovering && !this.ignoreHover) || (this.focused && !this.ignoreFocus);
      return this.motion && this.ready && !this.paused && !held && !this.hidden && this.slides.length > 1;
    },
  },
  watch: {
    running: {
      handler(on) {
        clearTimeout(this.timer);
        if (on) this.schedule();
      },
    },
    hovering(on) {
      if (!on) this.ignoreHover = false;
    },
    focused(on) {
      if (!on) this.ignoreFocus = false;
    },
    index(now, before) {
      if (before !== now && !this.leaving.includes(before)) this.leaving.push(before);
      const done = before;
      setTimeout(() => {
        this.leaving = this.leaving.filter((i) => i !== done);
      }, this.fade + 150);
      if (this.running) this.schedule();
    },
  },
  mounted() {
    // A page served just before a new season starts switches to the new slideshow.
    const now = heroCarousel(this.hero).id;
    if (now !== this.carouselId) {
      this.index = 0;
      this.leaving = [];
      this.carouselId = now;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.motion = !reduce.matches;
    this.paused = reduce.matches; // the button then offers "Play" for anyone who wants it
    this.onVisibility = () => (this.hidden = document.hidden);
    document.addEventListener("visibilitychange", this.onVisibility);
    // The first photo may already be loaded (from cache) before Vue attached its load handler.
    const first = this.$el.querySelector(".hero__image");
    if (first && first.complete && first.naturalWidth) this.ready = true;
  },
  beforeDestroy() {
    clearTimeout(this.timer);
    document.removeEventListener("visibilitychange", this.onVisibility);
  },
  methods: {
    mediaUrl,
    mediaSrcset,
    togglePlay() {
      this.paused = !this.paused;
      this.ignoreHover = !this.paused && this.hovering;
      this.ignoreFocus = !this.paused && this.focused;
    },
    schedule() {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.advance(), this.interval);
    },
    // Move on only once the next photo has arrived, so a slow connection never fades to a
    // half-loaded picture; check again shortly if it hasn't.
    advance() {
      const next = (this.index + 1) % this.slides.length;
      const slide = this.$el.querySelectorAll(".hero__slide")[next];
      const img = slide && slide.querySelector(".hero__image");
      if (img && !(img.complete && img.naturalWidth)) {
        this.timer = setTimeout(() => this.running && this.advance(), 300);
        return;
      }
      this.go(this.index + 1);
    },
    go(i) {
      const n = this.slides.length;
      this.ready = true;
      this.index = ((i % n) + n) % n;
    },
    touchStart(e) {
      const t = e.changedTouches[0];
      this.touch = { x: t.clientX, y: t.clientY };
    },
    // A sideways swipe moves to the next or previous photo; mostly vertical ones scroll the page.
    touchEnd(e) {
      if (!this.touch) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - this.touch.x;
      const dy = t.clientY - this.touch.y;
      this.touch = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) this.go(this.index + (dx < 0 ? 1 : -1));
    },
  },
};
</script>

<style>
.hero {
  position: relative;
  display: flex;
  align-items: center;
  min-height: clamp(520px, 44vw, 680px);
  overflow: hidden;
  background: #2b3a2f;
}
.hero__slides,
.hero__slide {
  position: absolute;
  inset: 0;
  margin: 0;
}
/* Its own layer, so the photos' stacking never lifts them above the shade, text or controls. */
.hero__slides {
  z-index: 0;
}
.hero__slide {
  opacity: 0;
}
/* The new photo fades in on top of the old one, which stays fully visible until it's covered. */
.hero__slide.is-active {
  z-index: 1;
  opacity: 1;
  transition: opacity var(--fade, 1s) ease-in-out;
}
.hero__slide.is-leaving {
  opacity: 1;
}
.hero__image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: var(--pos);
  transform-origin: 60% 50%;
}
/* A slow push-in on the photo that's showing. */
.hero__slide.is-kenburns .hero__image {
  /* Runs for the photo's whole turn plus its fade out, so it never stops or snaps back on screen. */
  animation: hero-kenburns var(--kenburns, 6s) linear both;
}
@keyframes hero-kenburns {
  from {
    transform: scale(1);
  }
  to {
    transform: scale(1.06);
  }
}
.hero__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(10, 18, 13, 0.74) 0%, rgba(10, 18, 13, 0.5) 34%, rgba(10, 18, 13, 0.12) 64%, rgba(10, 18, 13, 0) 82%),
    linear-gradient(0deg, rgba(10, 18, 13, 0.45) 0%, rgba(10, 18, 13, 0) 32%);
  pointer-events: none;
}
.hero__content {
  position: relative;
  width: 100%;
  max-width: var(--max-wide);
  margin: 0 auto;
  padding: 64px 56px 96px;
  color: #fff;
}
.hero__eyebrow {
  margin: 0 0 18px;
  font: 600 13px/1 var(--font-sans);
  letter-spacing: 0.32em;
  text-transform: uppercase;
  color: #f1e4c4;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.4);
}
/* Display serif: refined and unhurried, in the spirit of travel and hospitality brands. */
.hero__title {
  max-width: 13ch;
  margin: 0;
  font: 500 clamp(2.9rem, 6.2vw, 5.6rem) / 1.02 var(--font-display);
  letter-spacing: -0.005em;
  text-shadow: 0 2px 22px rgba(0, 0, 0, 0.35);
  text-wrap: balance;
}
.hero__subtitle {
  max-width: 36ch;
  margin: 24px 0 0;
  font: italic 400 clamp(1.1rem, 1.7vw, 1.45rem) / 1.5 var(--font-display);
  color: rgba(255, 255, 255, 0.92);
  text-shadow: 0 1px 10px rgba(0, 0, 0, 0.45);
}
.hero__caption {
  position: absolute;
  right: 28px;
  bottom: 26px;
  margin: 0;
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(10, 18, 13, 0.45);
  font: italic 500 15px/1.2 var(--font-display);
  letter-spacing: 0.02em;
  color: #fff;
  backdrop-filter: blur(4px);
}
.hero__controls {
  position: absolute;
  left: 50%;
  bottom: 22px;
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  max-width: var(--max-wide);
  padding: 0 56px;
  transform: translateX(-50%);
  pointer-events: none; /* the strip is full width; only the buttons themselves count as hovering */
}
.hero__pause,
.hero__dots {
  pointer-events: auto;
}
.hero__pause {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 50%;
  background: rgba(10, 18, 13, 0.25);
  color: #fff;
  cursor: pointer;
}
.hero__pause:hover {
  background: rgba(10, 18, 13, 0.5);
}
.hero__dots {
  display: flex;
  gap: 4px;
}
/* A 44px tap target around each thin bar. */
.hero__dot {
  display: grid;
  align-items: center;
  width: 44px;
  height: 32px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.hero__dot::before {
  content: "";
  grid-area: 1 / 1;
  height: 3px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.4);
}
.hero__dot-fill {
  grid-area: 1 / 1;
  height: 3px;
  border-radius: 2px;
  background: #fff;
  transform: scaleX(0);
  transform-origin: left;
}
.hero__dot.is-active .hero__dot-fill {
  transform: scaleX(1);
}
/* While playing, the active bar fills up over the time until the next photo. */
.hero__dot.is-active .hero__dot-fill[style] {
  animation: hero-progress linear both;
}
@keyframes hero-progress {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}
.hero__pause:focus-visible,
.hero__dot:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
@media (max-width: 720px) {
  .hero {
    align-items: flex-end;
    min-height: 600px;
  }
  .hero__image {
    object-position: var(--pos-mobile);
  }
  .hero__shade {
    background: linear-gradient(0deg, rgba(10, 18, 13, 0.88) 0%, rgba(10, 18, 13, 0.6) 48%, rgba(10, 18, 13, 0.12) 100%);
  }
  .hero__content {
    padding: 40px 20px 84px;
  }
  .hero__eyebrow {
    font-size: 12px;
    letter-spacing: 0.26em;
  }
  .hero__controls {
    padding: 0 20px;
    bottom: 18px;
  }
  .hero__caption {
    top: 16px;
    right: 16px;
    bottom: auto;
    font-size: 14px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .hero__slide {
    transition: none;
  }
  .hero__slide.is-kenburns .hero__image,
  .hero__dot.is-active .hero__dot-fill[style] {
    animation: none;
  }
}
</style>
