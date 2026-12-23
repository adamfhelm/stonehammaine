<template>
  <transition name="fade">
    <div v-if="open" class="video-modal" @click.self="close">
      <div
        ref="dialog"
        class="video-modal__dialog"
        :class="{ 'video-modal__dialog--file': url && isFile }"
        role="dialog"
        aria-modal="true"
        aria-labelledby="video-modal-title"
        @keydown.esc="close"
        @keydown.tab="trapFocus"
      >
        <div class="video-modal__bar">
          <h2 id="video-modal-title" class="video-modal__title">{{ title }}</h2>
          <button ref="closeButton" type="button" class="icon-button video-modal__close" aria-label="Close video" @click="close">
            <SiteIcon name="x" :size="24" :stroke-width="2" />
          </button>
        </div>
        <div v-if="url && isFile" class="video-modal__frame video-modal__frame--file">
          <video :key="src" :src="src" :poster="posterSrc" controls autoplay playsinline preload="metadata">
            Your browser can't play this video. <a :href="src">Download it</a> instead.
          </video>
        </div>
        <div v-else-if="url" class="video-modal__frame">
          <iframe
            :src="src"
            :title="title"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen
          />
        </div>
        <div v-if="list.length > 1" class="video-modal__more" role="group" aria-label="More videos">
          <button
            v-for="(v, i) in list"
            :key="v.url"
            type="button"
            class="video-modal__choice"
            :aria-pressed="String(i === current)"
            @click="current = i"
          >
            <img v-if="v.poster" :src="mediaUrl(v.poster)" alt="" width="40" height="40" />
            <SiteIcon v-else name="play" :size="18" />
            <span>{{ v.title }}</span>
          </button>
        </div>
        <div v-if="!url" class="video-modal__empty">
          <SiteIcon name="play" :size="40" />
          <p>The Stoneham video is coming soon.</p>
          <p class="video-modal__hint">Set <code>videoUrl</code> in <code>content/site.json</code> to show it here.</p>
        </div>
      </div>
    </div>
  </transition>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import { mediaUrl } from "~/utils/content";

export default {
  name: "VideoModal",
  components: { SiteIcon },
  props: {
    open: { type: Boolean, default: false },
    // [{ url, poster?, title }]: the first plays when the dialog opens; with more than one,
    // buttons under the player switch between them.
    videos: { type: Array, default: () => [] },
  },
  data() {
    return { current: 0 };
  },
  computed: {
    list() {
      return this.videos.filter((v) => v && v.url);
    },
    video() {
      return this.list[this.current] || {};
    },
    url() {
      return this.video.url || "";
    },
    title() {
      return this.video.title || "Video";
    },
    poster() {
      return this.video.poster || "";
    },
    src() {
      return mediaUrl(this.url);
    },
    posterSrc() {
      return this.poster ? mediaUrl(this.poster) : undefined;
    },
    // A video file (e.g. from the media bucket) rather than a YouTube/Vimeo embed page
    isFile() {
      return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(this.url);
    },
  },
  watch: {
    open(value) {
      if (value) {
        this.current = 0;
        this.returnTo = document.activeElement;
        document.documentElement.classList.add("no-scroll");
        this.$nextTick(() => this.$refs.closeButton && this.$refs.closeButton.focus());
      } else {
        document.documentElement.classList.remove("no-scroll");
        if (this.returnTo && this.returnTo.focus) this.returnTo.focus();
      }
    },
  },
  beforeDestroy() {
    document.documentElement.classList.remove("no-scroll");
  },
  methods: {
    mediaUrl,
    close() {
      this.$emit("close");
    },
    trapFocus(event) {
      // The iframe is the only other focus stop; keep Tab inside the dialog.
      // Skip the fallback link inside <video>: it is never shown when the video plays.
      const focusable = [...this.$refs.dialog.querySelectorAll("button, iframe, video, a[href]")].filter(
        (el) => !el.closest("video") || el.tagName === "VIDEO"
      );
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
.video-modal {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(10, 16, 12, 0.82);
}
.video-modal__dialog {
  width: min(960px, 100%);
  background: #111;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
}
.video-modal__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 8px 8px 20px;
}
.video-modal__title {
  margin: 0;
  font: var(--type-card-title);
  color: #fff;
}
.video-modal__close {
  color: #fff;
}
.video-modal__close:hover {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
}
.video-modal__frame {
  position: relative;
  aspect-ratio: 16 / 9;
}
.video-modal__frame iframe {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
}
/* Video files keep their own shape, so portrait phone videos aren't letterboxed
   into a widescreen box: the dialog shrinks to fit the video. */
.video-modal__dialog--file {
  width: auto;
  min-width: min(320px, 100%);
  max-width: min(960px, 100%);
}
.video-modal__frame--file {
  aspect-ratio: auto;
  display: flex;
  justify-content: center;
  background: #000;
}
.video-modal__frame--file video {
  display: block;
  width: auto;
  height: auto;
  max-width: 100%;
  /* Room for the title bar and, with several videos, the row of choices. */
  max-height: calc(100vh - 190px);
}
.video-modal__more {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 12px 12px;
}
.video-modal__choice {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 4px 14px 4px 4px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 999px;
  background: transparent;
  color: #fff;
  font: 600 14px/1.2 var(--font-sans);
  cursor: pointer;
}
.video-modal__choice img {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
}
.video-modal__choice .site-icon {
  margin-left: 10px;
}
.video-modal__choice:hover {
  background: rgba(255, 255, 255, 0.12);
}
.video-modal__choice[aria-pressed="true"] {
  background: #fff;
  border-color: #fff;
  color: #111;
}
.video-modal__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  aspect-ratio: 16 / 9;
  padding: 24px;
  color: #fff;
  text-align: center;
  background: linear-gradient(135deg, var(--green-deep), var(--forest));
}
.video-modal__empty p {
  margin: 0;
  font: 400 18px/1.5 var(--font-sans);
}
.video-modal__hint {
  font-size: 14px !important;
  color: var(--sage-light);
}
</style>
