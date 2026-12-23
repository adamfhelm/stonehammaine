<template>
  <svg
    class="site-logo"
    :class="{ 'site-logo--light': light }"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 376 64"
    aria-hidden="true"
    focusable="false"
  >
    <!-- mountain outline behind the trees -->
    <path
      class="site-logo__mountain"
      d="M4 40 L30 20 L40 28 L60 8 L76 22 L86 17 L98 26"
      fill="none"
      stroke-width="2.4"
      stroke-linejoin="round"
      stroke-linecap="round"
    />
    <path class="site-logo__trees" :d="trees" />
    <text class="site-logo__name" x="104" y="38">Stoneham, Maine</text>
    <text class="site-logo__tag" x="118" y="58" textLength="238" lengthAdjust="spacing">LAKES • MOUNTAINS • WILDERNESS</text>
  </svg>
</template>

<script>
// Tiered pine silhouette centred on cx, standing on y=base.
function pine(cx, base, h, w, tiers = 4) {
  const top = base - h;
  const right = [];
  for (let i = 1; i <= tiers; i++) {
    const y = top + h * ((0.86 * i) / tiers);
    const outer = (w / 2) * Math.pow(i / tiers, 0.85);
    right.push([cx + outer, y]);
    if (i < tiers) right.push([cx + outer * 0.45, y]);
  }
  const tw = Math.max(w * 0.07, 1.4);
  right.push([cx + tw, top + h * 0.86], [cx + tw, base]);
  const left = right.map(([x, y]) => [2 * cx - x, y]).reverse();
  const pts = [[cx, top], ...right, ...left];
  return "M" + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L") + "Z";
}

export default {
  name: "SiteLogo",
  props: { light: { type: Boolean, default: false } },
  computed: {
    trees() {
      return pine(22, 60, 46, 26, 4) + pine(46, 60, 34, 21, 4) + pine(68, 60, 40, 24, 4);
    },
  },
};
</script>

<style>
.site-logo {
  display: block;
  height: 100%;
  width: auto;
  overflow: visible;
}
.site-logo__mountain {
  stroke: var(--brass, #a28b63);
}
.site-logo__trees {
  fill: var(--green, #294634);
}
.site-logo__name {
  font-family: "Merriweather", Georgia, serif;
  font-weight: 700;
  font-size: 30px;
  letter-spacing: -0.5px;
  fill: var(--green, #294634);
}
.site-logo__tag {
  font-family: "Source Sans 3", "Source Sans Pro", system-ui, sans-serif;
  font-weight: 600;
  font-size: 10.5px;
  letter-spacing: 2.6px;
  fill: var(--charcoal, #282d29);
}
.site-logo--light .site-logo__trees,
.site-logo--light .site-logo__name,
.site-logo--light .site-logo__tag {
  fill: #fff;
}
.site-logo--light .site-logo__mountain {
  stroke: var(--brass-light, #d9ccae);
}
</style>
