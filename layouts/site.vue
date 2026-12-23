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
      meta: [{ hid: "theme-color", name: "theme-color", content: "#294634" }],
    };
  },
};
</script>

<style>
.site-body {
  margin: 0;
  background: #f4f2e9 !important;
}
html.no-scroll,
html.no-scroll body {
  overflow: hidden;
}
.site {
  /* Palette: Forest, Parchment, Sage, Antique brass and Charcoal; every other color is a shade of these. */
  --forest: #294634;
  --parchment: #f4f2e9;
  --sage: #8b9682;
  --brass: #a28b63;
  --charcoal: #282d29;

  --green: var(--forest);
  --green-hover: #1f3628;
  --green-deep: #1d3125;
  --green-tint: rgba(41, 70, 52, 0.08);
  --sage-tint: #e4e6dd;
  --sage-light: #c5ccbd;
  --sage-deep: #5f6b57;
  --brass-deep: #8a744f; /* brass dark enough for focus rings on parchment */
  --brass-text: #7d6845; /* brass dark enough for small text on parchment */
  --brass-light: #d9ccae; /* brass for use on dark backgrounds and photos */
  --brass-tint: #efe9dc;
  --gold: var(--brass);
  --focus: var(--brass-deep);
  --paper: var(--parchment);
  --band: #faf9f4;
  --card: #ebe8dd;
  --sand: #e6e2d5;
  --ink: var(--charcoal);
  --ink-soft: #4a504b;
  --line: #e0ddd1;
  --line-strong: #d0d3c8;
  --radius-lg: 14px;
  --max-wide: 1320px;
  --font-serif: "Merriweather", Georgia, "Times New Roman", serif;
  --font-display: "Cormorant Garamond", "Cormorant", Garamond, "Times New Roman", serif;
  --font-sans: "Source Sans 3", "Source Sans Pro", system-ui, -apple-system, "Segoe UI", sans-serif;

  /* Type: one style for each kind of element, used everywhere on the site. */
  --type-headline: 500 clamp(2.6rem, 5.6vw, 5rem) / 1.04 var(--font-display); /* page titles and the home headline */
  --type-lead: italic 400 clamp(1.1rem, 1.6vw, 1.4rem) / 1.5 var(--font-display); /* the line under a headline */
  --type-section: 600 clamp(1.7rem, 2.5vw, 2.2rem) / 1.15 var(--font-display); /* section headings */
  --type-card-title: 700 1.15rem / 1.3 var(--font-serif); /* names of places, businesses, events and links */
  --type-small-title: 700 0.95rem / 1.3 var(--font-serif); /* names in small map popups */
  --type-subhead: 700 1rem / 1.3 var(--font-serif); /* small headings inside sections and the footer */
  --type-label: 600 0.85rem / 1.2 var(--font-sans); /* spaced capitals: labels and eyebrows */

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

/* Page titles (every page, including Search): one style site-wide. */
:where(.site) .section-page__title {
  margin: 0 0 10px;
  font: var(--type-headline);
  color: var(--ink);
}

/* Focus: always visible for keyboard users */
.site a:focus-visible,
.site button:focus-visible,
.site input:focus-visible,
.site iframe:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 3px;
}
.site .hero a:focus-visible,
.site .hero button:focus-visible {
  outline-color: var(--brass-light);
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
  background: var(--sage-tint);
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
