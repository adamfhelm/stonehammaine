// Google Tag Manager for the live site. Whatever tags the container holds (Google Analytics,
// etc.) are set up in tagmanager.google.com, not here.
//
// Loads only on the public domain, so visits while developing (localhost) or on a staging server
// aren't counted. Page changes inside the site don't reload the page: GA4's enhanced measurement
// ("page changes based on browser history events", on by default) counts them, and each one is
// also pushed to the dataLayer as a "nuxt_page_view" event for any tag that wants it.

const GTM_ID = "GTM-KP76KLMW";
const LIVE_HOSTS = ["stonehammaine.com", "www.stonehammaine.com"];

export default ({ app }) => {
  if (!LIVE_HOSTS.includes(window.location.hostname)) return;

  // The standard Tag Manager snippet.
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
  document.head.appendChild(script);

  // After each move to another page (the title is updated a moment after the route changes).
  app.router.afterEach((to, from) => {
    if (to.fullPath === from.fullPath || !from.name) return;
    setTimeout(() => {
      window.dataLayer.push({
        event: "nuxt_page_view",
        page_path: to.fullPath,
        page_location: window.location.href,
        page_title: document.title,
      });
    }, 250);
  });
};
