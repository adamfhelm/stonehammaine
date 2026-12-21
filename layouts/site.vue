<template>
  <div class="site">
    <a class="skip-link" href="#main">Skip to main content</a>
    <SiteHeader />
    <main id="main" tabindex="-1">
      <Nuxt />
    </main>
    <SiteFooter />
  </div>
</template>

<script>
// Layout for the public visitor site. Deliberately independent of Vuetify
// (used by the app's admin/auth pages) so it can be styled to the design.
import SiteHeader from "~/components/site/SiteHeader.vue";
import SiteFooter from "~/components/site/SiteFooter.vue";

export default {
  components: { SiteHeader, SiteFooter },
  head() {
    return {
      htmlAttrs: { lang: "en" },
      bodyAttrs: { class: "site-body" },
      meta: [{ hid: "theme-color", name: "theme-color", content: "#2F5233" }],
    };
  },
};
</script>

<style>
.site-body {
  margin: 0;
  background: #f7f4ec !important;
}
html.no-scroll,
html.no-scroll body {
  overflow: hidden;
}
.site {
  --green: #2f5233;
  --green-hover: #24412a;
  --green-deep: #1f3824;
  --green-tint: rgba(47, 82, 51, 0.08);
  --paper: #f7f4ec;
  --band: #fbfaf6;
  --card: #efebe0;
  --sand: #ece7da;
  --ink: #1f2421;
  --ink-soft: #4d524c;
  --line: #e3ded1;
  --line-strong: #d6d0c0;
  --radius-lg: 14px;
  --max-wide: 1320px;
  --font-serif: "Merriweather", Georgia, "Times New Roman", serif;
  /* Headline display face (home page hero). */
  --font-display: "Cormorant Garamond", "Cormorant", Garamond, "Times New Roman", serif;
  --font-sans: "Source Sans 3", "Source Sans Pro", system-ui, -apple-system, "Segoe UI", sans-serif;

  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--paper);
  color: var(--ink);
  font: 400 17px/1.55 var(--font-sans);
  -webkit-font-smoothing: antialiased;
}
.site *,
.site *::before,
.site *::after {
  box-sizing: border-box;
}
.site main {
  flex: 1;
  outline: none;
}
.site img {
  max-width: 100%;
}
/* zero-specificity default so component link styles always win */
:where(.site) a {
  color: var(--green);
}

/* Focus: always visible for keyboard users */
.site a:focus-visible,
.site button:focus-visible,
.site input:focus-visible,
.site iframe:focus-visible {
  outline: 3px solid #e0a526;
  outline-offset: 3px;
}
.site .hero a:focus-visible,
.site .hero button:focus-visible,
.site .feature-card:focus-visible {
  outline-color: #ffd166;
}

.skip-link {
  position: absolute;
  left: 12px;
  top: -60px;
  z-index: 300;
  padding: 10px 16px;
  border-radius: 8px;
  background: var(--green);
  color: #fff !important;
  font-weight: 600;
  text-decoration: none;
}
.skip-link:focus {
  top: 12px;
}
.visually-hidden {
  position: absolute !important;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* Buttons */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 44px;
  padding: 10px 24px;
  border: 2px solid transparent;
  border-radius: 999px;
  font: 600 16px/1.2 var(--font-sans);
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.btn--lg {
  min-height: 54px;
  padding: 12px 28px;
  font-size: 18px;
}
.site .btn--primary {
  background: var(--green);
  color: #fff;
}
.site .btn--primary:hover {
  background: var(--green-hover);
}
.site .btn--ghost {
  background: rgba(0, 0, 0, 0.15);
  border-color: #fff;
  color: #fff;
}
.site .btn--ghost:hover {
  background: #fff;
  color: var(--ink);
}
.site .btn--light {
  background: #fff;
  color: var(--green-deep);
}
.site .btn--light:hover {
  background: #e6ede4;
}
.site .text-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font: 600 15px/1.2 var(--font-sans);
  color: var(--ink);
  text-decoration: none;
  white-space: nowrap;
}
.site .text-link:hover {
  color: var(--green);
  text-decoration: underline;
}

@media (prefers-reduced-motion: reduce) {
  .site *,
  .site *::before,
  .site *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}
</style>
