<template>
  <div class="section-page">
    <template v-if="page">
      <header class="section-page__head" :class="{ 'section-page__head--compact': page.map }">
        <div class="section-page__wrap">
          <nav aria-label="Breadcrumb" class="breadcrumb">
            <ol>
              <li><NuxtLink to="/">Home</NuxtLink></li>
              <li v-for="crumb in breadcrumbs" :key="crumb.path">
                <SiteIcon name="chevron-right" :size="14" />
                <NuxtLink v-if="crumb.path !== path" :to="crumb.path">{{ crumb.title }}</NuxtLink>
                <span v-else aria-current="page">{{ crumb.title }}</span>
              </li>
            </ol>
          </nav>
          <h1 class="section-page__title">{{ page.title }}</h1>
          <!-- On map pages the intro sits beside the map instead (ExploreMap). -->
          <p v-if="!page.map" class="section-page__intro">{{ page.intro }}</p>
        </div>
      </header>

      <div class="section-page__wrap section-page__content">
        <section v-if="page.map" id="explore-map" class="section-block section-block--map" aria-label="Explore the map">
          <ExploreMap :config="page.map" :intro="page.intro" />
        </section>

        <p v-if="page.contact" class="section-block">
          <a :href="contactHref()" class="btn btn--primary btn--lg">
            <SiteIcon name="mail" :size="20" />
            Contact
          </a>
        </p>

        <!-- A topic page (page.focus) with its own listings leaves these out: they only repeat them. -->
        <section v-if="children.length && !(page.focus && listingGroups.length)" class="section-block" aria-labelledby="explore-more">
          <h2 id="explore-more" class="section-block__title">In this section</h2>
          <ul class="child-links">
            <li v-for="child in children" :key="child.path">
              <NuxtLink :to="child.path" class="child-link">
                <span>
                  <strong>{{ child.title }}</strong>
                  <span>{{ child.intro }}</span>
                </span>
                <SiteIcon name="arrow-right" :size="20" :stroke-width="2" />
              </NuxtLink>
            </li>
          </ul>
        </section>

        <!-- Activities with photos: a short write-up and a row of photos that open large. -->
        <section
          v-for="activity in page.activities || []"
          :id="activity.id"
          :key="activity.id"
          class="section-block activity"
          :aria-labelledby="activity.id + '-heading'"
        >
          <h2 :id="activity.id + '-heading'" class="section-block__title">{{ activity.title }}</h2>
          <p class="activity__text">{{ activity.text }}</p>
          <ul class="activity__photos">
            <li v-for="(photo, i) in activity.photos" :key="photo.src">
              <button type="button" class="activity__photo" :aria-label="'Enlarge photo: ' + photo.alt" @click="enlarge(activity, i, $event.currentTarget)">
                <img :src="mediaUrl(photo.src)" :alt="photo.alt" width="640" height="480" loading="lazy" decoding="async" />
              </button>
            </li>
          </ul>
        </section>

        <!-- On a finished page an empty events list is left out rather than shown as "none yet". -->
        <section v-if="page.events && (eventList.length || !page.complete)" class="section-block" aria-labelledby="events-heading">
          <h2 id="events-heading" class="section-block__title">Upcoming events</h2>
          <ul v-if="eventList.length" class="event-list">
            <li v-for="event in eventList" :key="event.id"><EventCard :event="event" /></li>
          </ul>
          <p v-else class="empty">No upcoming events are listed yet.</p>
        </section>

        <!-- Cards / map switch (page.focus.toggle): two toggle buttons, the choice kept in ?view=map.
             The cards stay in the page while the map shows, so search engines still see them. -->
        <div v-if="toggleable" class="view-bar">
          <p class="view-bar__count">
            <template v-if="view === 'map'">{{ mapCount }} {{ mapCount === 1 ? "place" : "places" }} on the map</template>
            <template v-else>{{ cardCount }} {{ cardCount === 1 ? "place" : "places" }}</template>
          </p>
          <div class="view-switch" role="group" aria-label="View as">
            <button type="button" class="view-switch__btn" :aria-pressed="String(view === 'cards')" @click="setView('cards')">
              <SiteIcon name="layout-grid" :size="18" :stroke-width="2" />
              Cards
            </button>
            <button type="button" class="view-switch__btn" :aria-pressed="String(view === 'map')" @click="setView('map')">
              <SiteIcon name="map" :size="18" :stroke-width="2" />
              Map
            </button>
          </div>
          <p class="visually-hidden" aria-live="polite">{{ viewAnnouncement }}</p>
        </div>

        <section
          v-for="(group, gi) in listingGroups"
          v-show="!toggleable || view === 'cards'"
          :key="gi"
          class="section-block"
          :aria-labelledby="'listings-' + gi"
        >
          <h2 :id="'listings-' + gi" class="section-block__title">{{ group.heading }}</h2>
          <ul v-if="group.items.length" class="listing-grid">
            <li v-for="item in group.items" :key="item.id"><ListingCard :item="item" /></li>
          </ul>
          <p v-else class="empty">Nothing listed here yet.</p>
        </section>

        <!-- Topic pages: the businesses and places come first, then a map of only this topic's pins. -->
        <section
          v-if="page.focus && (!toggleable || view === 'map')"
          class="section-block"
          :class="{ 'section-block--map-view': toggleable }"
          aria-labelledby="focus-map-heading"
        >
          <h2 id="focus-map-heading" class="section-block__title" :class="{ 'visually-hidden': toggleable }">
            {{ page.focus.heading || "On the map" }}
          </h2>
          <FocusMap :categories="page.focus.categories" :label="`Topographic map: ${page.title}`" />
        </section>
      </div>
      <PhotoViewer :photo="photo" @close="photo = null" />
    </template>

    <!-- A business with a page of its own (utils/content.js businessPath): only that business. -->
    <template v-else-if="business">
      <header class="section-page__head section-page__head--detail">
        <div class="section-page__wrap">
          <nav aria-label="Breadcrumb" class="breadcrumb">
            <ol>
              <li><NuxtLink to="/">Home</NuxtLink></li>
              <li v-for="crumb in breadcrumbs" :key="crumb.path">
                <SiteIcon name="chevron-right" :size="14" />
                <NuxtLink :to="crumb.path">{{ crumb.title }}</NuxtLink>
              </li>
              <li>
                <SiteIcon name="chevron-right" :size="14" />
                <span aria-current="page">{{ business.name }}</span>
              </li>
            </ol>
          </nav>
          <h1 id="business-title" class="section-page__title">{{ business.name }}</h1>
        </div>
      </header>
      <div class="section-page__wrap">
        <BusinessDetail :item="business" title-id="business-title" :back-to="breadcrumbs[breadcrumbs.length - 1]" @enlarge="photo = $event" />
      </div>
      <PhotoViewer :photo="photo" @close="photo = null" />
    </template>

    <div v-else class="section-page__wrap not-found">
      <h1 class="section-page__title">Page not found</h1>
      <p class="section-page__intro">We couldn't find that page. Try one of these instead:</p>
      <ul class="child-links">
        <li v-for="item in topLevel" :key="item.href">
          <SiteLink :to="item.href" class="child-link">
            <strong>{{ item.label }}</strong>
            <SiteIcon name="arrow-right" :size="20" :stroke-width="2" />
          </SiteLink>
        </li>
      </ul>
    </div>
  </div>
</template>

<script>
import SiteIcon from "~/components/site/SiteIcon.vue";
import SiteLink from "~/components/site/SiteLink.vue";
import ListingCard from "~/components/site/ListingCard.vue";
import BusinessDetail from "~/components/site/BusinessDetail.vue";
import ExploreMap from "~/components/site/ExploreMap.vue";
import FocusMap from "~/components/site/FocusMap.vue";
import EventCard from "~/components/site/EventCard.vue";
import PhotoViewer from "~/components/site/PhotoViewer.vue";
import { site, pages, navigation, events, contactHref, getPage, getBusiness, mediaUrl, normalizePath, listingsFor, seoHead, localBusinessJsonLd } from "~/utils/content";
import { upcomingEvents, eventJsonLd } from "~/utils/events";
import { placesFor } from "~/utils/map-places";

const SOURCE_HEADINGS = { businesses: "Listings", landmarks: "Places" };

export default {
  name: "SectionPage",
  components: { SiteIcon, SiteLink, ListingCard, BusinessDetail, ExploreMap, FocusMap, EventCard, PhotoViewer },
  layout: "site",
  asyncData({ route, res }) {
    if (process.server && res && !getPage(route.path) && !getBusiness(route.path)) res.statusCode = 404;
    return {};
  },
  data() {
    return { photo: null, view: this.$route.query.view === "map" ? "map" : "cards", viewAnnouncement: "" };
  },
  watch: {
    // Another page, or a link with ?view= while here: take the view from the address.
    $route(to) {
      this.view = to.query.view === "map" ? "map" : "cards";
      this.viewAnnouncement = "";
    },
  },
  computed: {
    path() {
      return normalizePath(this.$route.path);
    },
    page() {
      return getPage(this.path);
    },
    // Only when there's no page at this path: a business's own page (/eat-stay/lodging/meadowbrook).
    business() {
      return this.page ? null : getBusiness(this.path);
    },
    breadcrumbs() {
      const crumbs = [];
      // A business's trail is its listing page's, then the business itself (added in the template).
      let p = this.business ? this.path.replace(/\/[^/]+$/, "") : this.path;
      while (p && pages[p]) {
        // shortTitle (pages.json): a page whose heading is a long headline gets a short name here.
        crumbs.unshift({ path: p, title: pages[p].shortTitle || pages[p].title });
        p = pages[p].parent;
      }
      return crumbs;
    },
    children() {
      return (this.page.children || []).map((p) => ({ path: p, title: pages[p].title, intro: pages[p].intro }));
    },
    eventList() {
      const list = upcomingEvents(events, this.page.events || {});
      return this.page.hideSamples ? list.filter((e) => !e.placeholder) : list;
    },
    toggleable() {
      return !!(this.page && this.page.focus && this.page.focus.toggle);
    },
    cardCount() {
      return this.listingGroups.reduce((n, g) => n + g.items.length, 0);
    },
    mapCount() {
      return this.toggleable ? placesFor(this.page.focus.categories).length : 0;
    },
    listingGroups() {
      return (this.page.listings || []).map((l) => {
        // hideSamples (pages.json) leaves out listings marked "Sample" on that page.
        const all = listingsFor(l).filter((i) => !(this.page.hideSamples && i.placeholder));
        return {
          heading: l.heading || SOURCE_HEADINGS[l.source] || "Listings",
          items: all,
        };
      });
    },
    topLevel() {
      return navigation;
    },
  },
  methods: {
    // Switch between the cards and the map, keeping the choice in the address so it can be shared
    // and survives a reload. history.replaceState, not the router, which would scroll to the top.
    setView(view) {
      if (view === this.view) return;
      this.view = view;
      this.viewAnnouncement = view === "map" ? "Showing the map." : "Showing the cards.";
      const url = new URL(window.location.href);
      if (view === "map") url.searchParams.set("view", "map");
      else url.searchParams.delete("view");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    },
    contactHref,
    mediaUrl,
    // Open an activity's photos large, starting at photo i.
    enlarge(activity, i, returnTo) {
      this.photo = {
        photos: activity.photos.map((p) => ({ src: mediaUrl(p.large || p.src), alt: p.alt })),
        index: i,
        caption: activity.title,
        returnTo,
      };
    },
  },
  head() {
    if (this.business) {
      const b = this.business;
      const lead = b.photos && b.photos.length ? b.photos[0].srcset[b.photos[0].srcset.length - 1].src : b.photo;
      const head = seoHead({ title: b.name, description: b.description, path: this.path, image: lead });
      head.script = [{ hid: "ld-page", type: "application/ld+json", json: [localBusinessJsonLd(b, site.url)] }];
      return head;
    }
    if (!this.page) return { title: `Page not found | ${site.name}`, meta: [{ hid: "robots", name: "robots", content: "noindex" }] };
    const head = seoHead({ title: this.page.title, description: this.page.intro, path: this.path });
    const ld = [
      ...this.listingGroups
        .flatMap((g) => g.items)
        .filter((i) => !i.placeholder && ["shop", "dining", "lodging", "outfitter"].includes(i.category))
        .map((i) => localBusinessJsonLd(i, site.url)),
      ...(this.page.events ? this.eventList.filter((e) => !e.placeholder).map((e) => eventJsonLd(e, site.url)) : []),
    ];
    if (ld.length) head.script = [{ hid: "ld-page", type: "application/ld+json", json: ld }];
    return head;
  },
};
</script>

<style>
.section-page__wrap {
  max-width: var(--max-wide);
  margin: 0 auto;
  padding: 0 28px;
}
.section-page__head {
  padding: 36px 0 32px;
  background: var(--band);
  border-bottom: 1px solid var(--line);
}
.breadcrumb ol {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  list-style: none;
  margin: 0 0 14px;
  padding: 0;
  font: 500 15px/1.3 var(--font-sans);
  color: var(--ink-soft);
}
.breadcrumb li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.breadcrumb a {
  color: var(--green);
}
.section-page__title {
  margin: 0 0 10px;
  font: 900 clamp(2rem, 4vw, 3rem) / 1.1 var(--font-serif);
  color: var(--ink);
}
.section-page__intro {
  max-width: 62ch;
  margin: 0;
  font: italic 400 clamp(1.05rem, 1.5vw, 1.25rem) / 1.55 var(--font-serif);
  color: var(--ink-soft);
}
.section-page__head--detail {
  padding-bottom: 24px;
}
.section-page__head--compact {
  padding: 22px 0 18px;
}
.section-page__head--compact .breadcrumb ol {
  margin-bottom: 8px;
}
.section-page__head--compact .section-page__title {
  margin: 0;
}
.section-block--map {
  margin-bottom: 36px;
}
.section-page__content {
  padding-top: 28px;
}
.section-block {
  margin-bottom: 44px;
}
/* ---- cards / map view switch ---- */
.view-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  margin-bottom: 22px;
}
.view-bar__count {
  margin: 0;
  color: var(--ink-soft);
  font: 600 16px/1.3 var(--font-sans);
}
.view-switch {
  display: inline-flex;
  padding: 4px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: #fff;
}
.view-switch__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px; /* comfortable touch target */
  padding: 0 20px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--green);
  font: 600 16px/1 var(--font-sans);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.view-switch__btn:hover {
  background: var(--green-tint);
}
.view-switch__btn[aria-pressed="true"] {
  background: var(--green);
  color: #fff;
}
.view-switch__btn:focus-visible {
  outline: 3px solid var(--gold, #e0a526);
  outline-offset: 2px;
}
@media (max-width: 600px) {
  .view-switch {
    flex: 1 1 100%;
  }
  .view-switch__btn {
    flex: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .view-switch__btn {
    transition: none;
  }
}
/* The map view gets the room the cards had. */
.section-block--map-view .focus-map .landmark-map__canvas {
  height: clamp(440px, 72vh, 720px);
}
.section-block__title {
  margin: 0 0 18px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-strong);
  font: 700 clamp(1.35rem, 2vw, 1.65rem) / 1.2 var(--font-serif);
}
.child-links {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 14px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.child-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 100%;
  padding: 18px 20px;
  border-radius: var(--radius-lg);
  background: #fff;
  border: 1px solid var(--line);
  color: var(--ink) !important;
  text-decoration: none;
}
.child-link strong {
  display: block;
  font: 700 18px/1.3 var(--font-serif);
}
.child-link span span {
  display: block;
  margin-top: 4px;
  font: 400 15px/1.45 var(--font-sans);
  color: var(--ink-soft);
}
.child-link .site-icon {
  color: var(--green);
}
.child-link:hover {
  border-color: var(--green);
}
.listing-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 20px;
  list-style: none;
  margin: 0;
  padding: 0;
}
/* Cards in a row are the same height, with "View details" lined up along the bottom. */
.listing-grid > li {
  display: flex;
}
.listing-grid > li > .listing {
  flex: 1;
}
.event-list {
  display: grid;
  gap: 14px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.empty {
  color: var(--ink-soft);
}
.not-found {
  padding-top: 56px;
}
.not-found .section-page__intro {
  margin-bottom: 28px;
}
@media (max-width: 600px) {
  .section-page__wrap {
    padding-left: 16px;
    padding-right: 16px;
  }
}
.activity__text {
  max-width: 68ch;
  margin: 0 0 18px;
  font: 400 18px/1.6 var(--font-sans);
  color: var(--ink-soft);
}
.activity__photos {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.activity__photo {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: 10px;
  overflow: hidden;
  background: var(--line);
  cursor: zoom-in;
}
.activity__photo img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  transition: transform 0.25s ease;
}
.activity__photo:hover img {
  transform: scale(1.03);
}
.activity__photo:focus-visible {
  outline: 3px solid var(--green);
  outline-offset: 3px;
}
@media (max-width: 600px) {
  .activity__photos {
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
  }
  .activity__text {
    font-size: 17px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .activity__photo img {
    transition: none;
  }
}
</style>
