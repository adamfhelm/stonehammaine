<template>
  <!-- "Watch the video": a button that opens the clip in a player over the page (a native <dialog>,
       so Escape, focus and the backdrop work as visitors expect). The video only downloads once
       the player opens. -->
  <div class="video-button">
    <button ref="open" type="button" class="video-button__open" @click="open">
      <SiteIcon name="play" :size="18" :stroke-width="2" />
      {{ video.label || "Watch the video" }}
      <span v-if="video.duration" class="video-button__duration">{{ video.duration }}</span>
    </button>
    <dialog ref="dialog" class="video-dialog" :aria-label="video.title" @close="closed" @click="backdrop">
      <div class="video-dialog__frame">
        <button type="button" class="video-dialog__close" aria-label="Close the video" @click="close">
          <SiteIcon name="x" :size="22" :stroke-width="2" />
        </button>
        <video
          v-if="playing"
          ref="player"
          class="video-dialog__video"
          :src="mediaUrl(video.src)"
          :poster="video.poster ? mediaUrl(video.poster) : null"
          controls
          autoplay
          playsinline
          preload="auto"
        >
          <p>{{ video.title }}: your browser can't play this video here. <a :href="mediaUrl(video.src)">Download it</a>.</p>
        </video>
        <p class="video-dialog__caption">{{ video.title }}</p>
      </div>
    </dialog>
  </div>
</template>

<script>
// video: { src, poster?, title, label?, duration? } with media paths like the photos' ("media/videos/...").
import SiteIcon from "./SiteIcon.vue";
import { mediaUrl } from "~/utils/content";

export default {
  name: "VideoButton",
  components: { SiteIcon },
  props: { video: { type: Object, required: true } },
  data() {
    return { playing: false };
  },
  methods: {
    mediaUrl,
    open() {
      this.playing = true;
      const d = this.$refs.dialog;
      if (d && d.showModal) d.showModal();
    },
    close() {
      const d = this.$refs.dialog;
      if (d && d.open) d.close();
    },
    // Closing (button, Escape or backdrop) stops the clip and returns focus to the button.
    closed() {
      this.playing = false;
      this.$nextTick(() => this.$refs.open && this.$refs.open.focus());
    },
    backdrop(e) {
      if (e.target === this.$refs.dialog) this.close();
    },
  },
};
</script>

<style>
.video-button__open {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 16px;
  border: 1.5px solid var(--green);
  border-radius: 999px;
  background: #fff;
  color: var(--green);
  font: 600 15px/1.2 var(--font-sans);
  cursor: pointer;
}
.video-button__open:hover {
  background: var(--green);
  color: #fff;
}
.video-button__open:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
.video-button__duration {
  font-weight: 400;
  opacity: 0.8;
}
.video-dialog {
  width: min(1100px, 94vw);
  max-width: none;
  max-height: 94vh;
  margin: auto; /* the site's reset removes the browser's centering */
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: #111;
  color: #fff;
  overflow: visible;
}
.video-dialog::backdrop {
  background: rgba(10, 16, 12, 0.82);
}
.video-dialog__frame {
  position: relative;
}
.video-dialog__video {
  display: block;
  width: 100%;
  max-height: 80vh;
  border-radius: 10px 10px 0 0;
  background: #000;
}
.video-dialog__caption {
  margin: 0;
  padding: 10px 14px 12px;
  font: 400 14px/1.4 var(--font-sans);
}
.video-dialog__close {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  color: var(--green-deep);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
  cursor: pointer;
}
.video-dialog__close:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
</style>
