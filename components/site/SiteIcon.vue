<template>
  <svg
    class="site-icon"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    :width="size"
    :height="size"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    v-html="paths"
  />
</template>

<script>
import { ICONS } from "./icons";

export default {
  name: "SiteIcon",
  props: {
    name: { type: String, required: true },
    size: { type: [Number, String], default: 24 },
    strokeWidth: { type: [Number, String], default: 1.75 },
  },
  computed: {
    paths() {
      return ICONS[this.name] || "";
    },
  },
};
</script>

<style>
.site-icon {
  display: inline-block;
  flex-shrink: 0;
  vertical-align: middle;
}
</style>
