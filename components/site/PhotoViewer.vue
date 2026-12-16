<template>
  <transition name="fade">
    <div v-if="photo" class="photo-viewer" @click.self="close">
      <figure
        ref="dialog"
        class="photo-viewer__dialog"
        role="dialog"
        aria-modal="true"
        :aria-label="(list.length > 1 ? 'Photos: ' : 'Photo: ') + photo.caption"
        @keydown.esc.stop.prevent="close"
        @keydown.tab="trapFocus"
        @keydown.left.prevent="go(index - 1)"
        @keydown.right.prevent="go(index + 1)"
        @click.self="close"
      >
        <button ref="closeButton" type="button" class="icon-button photo-viewer__close" aria-label="Zoom back out" @click="close">
          <SiteIcon name="x" :size="24" :stroke-width="2" />
        </button>

        <!-- Click a photo (or the backdrop, ×, Esc) to zoom back out. Several photos: a strip you swipe,
             scroll or step through with the arrows. -->
        <img v-if="list.length === 1" class="photo-viewer__image" :src="list[0].src" :alt="list[0].alt" @click="close" />
        <div
          v-else
          ref="track"
          class="photo-viewer__track"
          :aria-label="`Photo ${index + 1} of ${list.length}. Use the arrow keys or swipe to move.`"
          role="group"
          @scroll.passive="onScroll"
          @wheel="onWheel"
          @click.self="close"
        >
          <div v-for="(p, i) in list" :key="p.src" class="photo-viewer__slide" @click.self="close">
            <img
              class="photo-viewer__image photo-viewer__image--slide"
              :src="p.src"
              :alt="p.alt"
              :loading="Math.abs(i - index) <= 1 ? 'eager' : 'lazy'"
              decoding="async"
              @click="close"
            />
          </div>
        </div>
        <template v-if="list.length > 1">
          <button type="button" class="photo-viewer__step photo-viewer__step--prev" :disabled="index === 0" aria-label="Previous photo" @click="go(index - 1)">
            <SiteIcon name="chevron-right" :size="28" :stroke-width="2.5" />
          </button>
          <button type="button" class="photo-viewer__step photo-viewer__step--next" :disabled="index === list.length - 1" aria-label="Next photo" @click="go(index + 1)">
            <SiteIcon name="chevron-right" :size="28" :stroke-width="2.5" />
          </button>
        </template>

        <figcaption class="photo-viewer__caption">
          <strong>{{ photo.caption }}</strong>
          <span v-if="list.length > 1" class="photo-viewer__count"> · {{ index + 1 }} / {{ list.length }}</span>
          <template v-if="current.credit">
            · Photo by {{ current.credit.author }},
            <a :href="current.credit.licenseUrl" target="_blank" rel="noopener license">{{ current.credit.license }}</a>
            (<a :href="current.credit.source" target="_blank" rel="noopener">source</a>)
          </template>
        </figcaption>
      </figure>
    </div>
  </transition>
</template>

<script>
// Full-screen photo view. `photo` is either one photo, { src, alt, caption, credit?, returnTo? },
// or a set, { photos: [{ src, alt, credit? }], index, caption, returnTo? }; null hides it.
// A set can be swiped, scrolled (trackpad or mouse wheel), stepped with the arrow buttons or keys.
// Esc, the × button or a click on the backdrop closes it ("close" carries the photo index shown last),
// and focus goes back to returnTo.
import SiteIcon from "./SiteIcon.vue";

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export default {
  name: "PhotoViewer",
  components: { SiteIcon },
  props: { photo: { type: Object, default: null } },
  data() {
    return { index: 0, wheelLock: 0 };
  },
  computed: {
    list() {
      if (!this.photo) return [];
      return this.photo.photos && this.photo.photos.length ? this.photo.photos : [this.photo];
    },
    current() {
      return this.list[this.index] || {};
    },
  },
  watch: {
    photo(value, old) {
      if (value && !old) {
        this.index = Math.min(value.index || 0, this.list.length - 1);
        document.documentElement.classList.add("no-scroll");
        this.$nextTick(() => {
          const track = this.$refs.track;
          if (track) track.scrollLeft = this.index * track.clientWidth;
          if (this.$refs.closeButton) this.$refs.closeButton.focus();
        });
      } else if (!value && old) {
        document.documentElement.classList.remove("no-scroll");
        if (old.returnTo && old.returnTo.isConnected) old.returnTo.focus();
      }
    },
  },
  beforeDestroy() {
    document.documentElement.classList.remove("no-scroll");
  },
  methods: {
    close() {
      this.$emit("close", this.index);
    },
    go(i) {
      const track = this.$refs.track;
      if (!track || i < 0 || i >= this.list.length) return;
      this.index = i;
      track.scrollTo({ left: i * track.clientWidth, behavior: reducedMotion() ? "auto" : "smooth" });
    },
    onScroll() {
      const track = this.$refs.track;
      this.index = Math.min(this.list.length - 1, Math.max(0, Math.round(track.scrollLeft / track.clientWidth)));
    },
    // A mouse wheel scrolls up and down: turn each wheel gesture into one step. Sideways
    // trackpad scrolling is left to the browser, which snaps to the nearest photo.
    onWheel(event) {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      const now = Date.now();
      if (now < this.wheelLock || Math.abs(event.deltaY) < 4) return;
      this.wheelLock = now + 450;
      this.go(this.index + (event.deltaY > 0 ? 1 : -1));
    },
    trapFocus(event) {
      const focusable = [...this.$refs.dialog.querySelectorAll("button:not([disabled]), a[href]")];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    },
  },
};
</script>

<style>
.photo-viewer {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(10, 16, 12, 0.92);
}
.photo-viewer__dialog {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 0;
  max-width: 100%;
  max-height: 100%;
}
.photo-viewer__image {
  display: block;
  max-width: min(1600px, 100%);
  max-height: calc(100vh - 110px);
  width: auto;
  height: auto;
  border-radius: 10px;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
  cursor: zoom-out;
}
/* The set: one full-width slide per photo, snapping into place. */
.photo-viewer__track {
  display: flex;
  width: calc(100vw - 32px);
  height: calc(100vh - 110px);
  overflow-x: auto;
  overflow-y: hidden;
  scroll-snap-type: x mandatory;
  overscroll-behavior: contain;
  scrollbar-width: none;
  touch-action: pan-x;
}
.photo-viewer__track::-webkit-scrollbar {
  display: none;
}
.photo-viewer__slide {
  flex: 0 0 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  scroll-snap-align: center;
  scroll-snap-stop: always;
}
.photo-viewer__image--slide {
  max-width: 100%;
  max-height: 100%;
}
.photo-viewer__close {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 2;
  color: #fff;
  background: rgba(10, 16, 12, 0.6);
}
.photo-viewer__close:hover {
  background: rgba(10, 16, 12, 0.85);
}
.photo-viewer__step {
  position: absolute;
  top: calc(50% - 30px);
  z-index: 2;
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border: 0;
  border-radius: 50%;
  color: #fff;
  background: rgba(10, 16, 12, 0.6);
  cursor: pointer;
}
.photo-viewer__step:hover:not(:disabled) {
  background: rgba(10, 16, 12, 0.85);
}
.photo-viewer__step:disabled {
  opacity: 0.25;
  cursor: default;
}
.photo-viewer__step--prev {
  left: 8px;
}
.photo-viewer__step--prev svg {
  transform: rotate(180deg);
}
.photo-viewer__step--next {
  right: 8px;
}
.photo-viewer__step:focus-visible,
.photo-viewer__close:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 2px;
}
.photo-viewer__caption {
  margin-top: 12px;
  font: 400 14px/1.45 var(--font-sans);
  color: rgba(255, 255, 255, 0.85);
  text-align: center;
}
.photo-viewer__caption strong {
  color: #fff;
}
.photo-viewer__caption a {
  color: #fff;
}
@media (max-width: 600px) {
  .photo-viewer {
    padding: 8px;
  }
  .photo-viewer__track {
    width: calc(100vw - 16px);
  }
  .photo-viewer__step {
    width: 44px;
    height: 44px;
  }
}
</style>
