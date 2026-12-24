<template>
  <div class="section-page">
    <template v-if="page">
      <header class="section-page__head" :class="{ 'section-page__head--compact': page.map, 'section-page__head--banner': page.banner }">
        <!-- A banner page (page.banner): a full-width photo with a headline, a line of text and a label. -->
        <template v-if="page.banner">
          <img
            class="section-page__banner-image"
            :src="mediaUrl(page.banner.image)"
            :srcset="(page.banner.srcset || []).map((s) => `${mediaUrl(s.src)} ${s.width}w`).join(', ') || null"
            :sizes="page.banner.sizes || '100vw'"
            :alt="page.banner.alt"
            :style="{ '--pos': page.banner.position || '50% 50%', '--pos-mobile': page.banner.mobilePosition || page.banner.position || '50% 50%' }"
            fetchpriority="high"
            decoding="async"
          />
          <span class="section-page__banner-shade" aria-hidden="true"></span>
        </template>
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
          <h1 class="section-page__title">{{ (page.banner && page.banner.title) || page.title }}</h1>
          <!-- On map pages the intro sits beside the map instead (ExploreMap), unless the page has a banner. -->
          <p v-if="!page.map || page.banner" class="section-page__intro">{{ page.intro }}</p>
          <p v-if="page.banner && page.banner.label" class="section-page__banner-label">{{ page.banner.label }}</p>
        </div>
      </header>

      <div class="section-page__wrap section-page__content">
        <section v-if="page.map" id="explore-map" class="section-block section-block--map" aria-label="Explore the map">
          <ExploreMap :config="page.map" :intro="page.mapIntro || page.intro" />
        </section>

        <p v-if="page.contact" class="section-block">
          <a :href="contactHref()" class="btn btn--primary btn--lg">
            <SiteIcon name="mail" :size="20" />
            Contact
          </a>
        </p>

        <!-- A topic page (page.focus) with its own listings leaves these out: they only repeat them. -->
        <SeasonGuide v-if="page.seasons" :seasons="page.seasons" />

        <section v-if="children.length && !page.seasons && !(page.focus && listingGroups.length)" class="section-block" aria-labelledby="explore-more">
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
          <VideoButton v-if="activity.video" class="activity__video" :video="activity.video" />
          <ul v-if="activity.cards && activity.cards.length" class="listing-grid activity__cards">
            <li v-for="card in activityCards(activity)" :key="card.id"><ListingCard :item="card" /></li>
          </ul>
          <ul v-if="activity.details && activity.details.length" class="activity__details">
            <li v-for="(line, i) in activity.details" :key="i">{{ line }}</li>
          </ul>
          <p v-if="activity.link || activity.contact" class="activity__links">
            <a v-if="activity.link" :href="activity.link.href" target="_blank" rel="noopener">
              <SiteIcon name="globe" :size="18" :stroke-width="2" />
              {{ activity.link.label }}<span class="visually-hidden"> (opens in a new tab)</span>
            </a>
            <a v-if="activity.contact" :href="'tel:+1' + activity.contact.replace(/\D/g, '')">
              <SiteIcon name="phone" :size="18" :stroke-width="2" />
              {{ activity.contact }}
            </a>
          </p>
          <p v-if="activity.source" class="activity__source">{{ activity.source }}</p>
          <ul v-if="activity.photos && activity.photos.length" class="activity__photos">
            <li v-for="(photo, i) in activity.photos" :key="photo.src">
              <button type="button" class="activity__photo" :aria-label="'Enlarge photo: ' + photo.alt" @click="enlarge(activity, i, $event.currentTarget)">
                <img :src="mediaUrl(photo.src)" :alt="photo.alt" :style="photo.position ? { objectPosition: photo.position } : null" width="640" height="480" loading="lazy" decoding="async" />
              </button>
            </li>
          </ul>
        </section>

        <!-- On a finished page an empty events list is left out rather than shown as "none yet". -->
        <section v-if="page.events && page.events.calendar" class="section-block" aria-labelledby="events-heading">
          <h2 id="events-heading" class="section-block__title">Upcoming events</h2>
          <EventsCalendar :events="calendarEvents" />
        </section>
        <!-- A topic page (Winter Activities) shows only the next few of its events as short date rows,
             special one-time events first, with the full calendar a click away. -->
        <UpcomingEvents
          v-else-if="page.events && (eventList.length || !page.complete)"
          class="section-block"
          heading-id="events-heading"
          columns
          :title="page.events.title || 'Upcoming events'"
          :events="eventPreview"
          more-label="Open the events calendar"
        />


        <section
          v-for="(group, gi) in page.focus ? [] : listingGroups"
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

        <!-- Topic pages (page.focus): their places as a list and a map together (PlacesExplorer): side by
             side on computers; on phones a list with a floating Map button, and swipe cards over the map. -->
        <section v-if="page.focus" class="section-block" aria-labelledby="places-heading">
          <h2 id="places-heading" class="section-block__title" :class="{ 'visually-hidden': !placesHeadingShown }">
            {{ page.focus.heading || "Places on the map" }}
          </h2>
          <PlacesExplorer :items="explorerItems" :label="`Topographic map: ${page.title}`" />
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
import PlacesExplorer from "~/components/site/PlacesExplorer.vue";
import UpcomingEvents from "~/components/site/UpcomingEvents.vue";
import EventsCalendar from "~/components/site/EventsCalendar.vue";
import PhotoViewer from "~/components/site/PhotoViewer.vue";
import SeasonGuide from "~/components/site/SeasonGuide.vue";
import VideoButton from "~/components/site/VideoButton.vue";
import redirects from "~/content/redirects.json";
import { site, pages, navigation, events, businesses, contactHref, getPage, getBusiness, mediaUrl, normalizePath, listingsFor, seoHead, localBusinessJsonLd } from "~/utils/content";
import { upcomingEvents, eventJsonLd } from "~/utils/events";
import { listingPlace, mapPlace, placesFor } from "~/utils/map-places";

const SOURCE_HEADINGS = { businesses: "Listings", landmarks: "Places" };

export default {
  name: "SectionPage",
  components: { SiteIcon, SiteLink, ListingCard, BusinessDetail, ExploreMap, PlacesExplorer, UpcomingEvents, EventsCalendar, PhotoViewer, SeasonGuide, VideoButton },
  layout: "site",
  asyncData({ route, res, redirect }) {
    // Pages that moved when sections were merged (content/redirects.json): send visitors on,
    // keeping any #section or ?query.
    const moved = redirects[normalizePath(route.path)];
    if (moved) return redirect(301, moved + (route.hash || ""), route.query);
    if (process.server && res && !getPage(route.path) && !getBusiness(route.path)) res.statusCode = 404;
    return {};
  },
  data() {
    return { photo: null };
  },
  computed: {
    path() {
      return normalizePath(this.$route.path);
    },
    page() {
      return getPage(this.path);
    },
    // Only when there's no page at this path: a business's own page (/unwind/lodging/meadowbrook).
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
    // The calendar gets every event (it works out the dates itself), samples left out on
    // pages that hide them.
    calendarEvents() {
      return this.page.hideSamples ? events.filter((e) => !e.placeholder) : events;
    },
    eventList() {
      const list = upcomingEvents(events, this.page.events || {});
      return this.page.hideSamples ? list.filter((e) => !e.placeholder) : list;
    },
    eventPreview() {
      const pool = this.page.hideSamples ? events.filter((e) => !e.placeholder) : events;
      return upcomingEvents(pool, { ...(this.page.events || {}), limit: 6, oneOffFirst: true });
    },
    // A topic page's places: its listings (each once), or without listings its map pins.
    explorerItems() {
      if (!this.page || !this.page.focus) return [];
      const listings = this.page.listings || [];
      // Pins marked exploreOnly show on the Explore map only (e.g. a stay that has its own card on the page).
      if (!listings.length) return placesFor(this.page.focus.categories).filter((p) => !p.exploreOnly).map(mapPlace);
      const seen = new Set();
      const out = [];
      listings.forEach((l, i) => {
        for (const item of this.listingGroups[i].items) {
          if (seen.has(item.id)) continue;
          seen.add(item.id);
          out.push(listingPlace(item, l.source));
        }
      });
      return out;
    },
    // On pages with other sections (Things to Do's links, Winter's activities) the places get a heading.
    placesHeadingShown() {
      return !!(this.children.length || this.page.seasons || (this.page.activities || []).length || this.page.events);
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
    contactHref,
    mediaUrl,
    // An activity's cards: a business by id ({ business: "meadowbrook" }) or a card written out in full.
    activityCards(activity) {
      return (activity.cards || [])
        .map((c) => (c.business ? businesses.find((b) => b.id === c.business) : c))
        .filter(Boolean);
    },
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
    const head = seoHead({ title: this.page.title, description: this.page.intro, path: this.path, image: this.page.banner && this.page.banner.image });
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
.section-page__intro {
  max-width: 62ch;
  margin: 0;
  font: var(--type-lead);
  color: var(--ink-soft);
}
.section-page__head--detail {
  padding-bottom: 24px;
}
/* Banner pages: the photo fills the header; the text sits on its darker left side. */
.section-page__head--banner {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: flex-end;
  min-height: clamp(380px, 38vw, 560px);
  padding: 28px 0 40px;
  overflow: hidden;
  background: var(--charcoal);
  border-bottom: 0;
}
.section-page__head--banner > .section-page__wrap {
  width: 100%;
}
.section-page__banner-image {
  position: absolute;
  inset: 0;
  z-index: -2;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: var(--pos);
}
.section-page__banner-shade {
  position: absolute;
  inset: 0;
  z-index: -1;
  background:
    linear-gradient(90deg, rgba(18, 24, 30, 0.62) 0%, rgba(18, 24, 30, 0.38) 38%, rgba(18, 24, 30, 0) 62%),
    linear-gradient(180deg, rgba(18, 24, 30, 0.35) 0%, rgba(18, 24, 30, 0) 30%);
}
.section-page__head--banner .breadcrumb {
  position: absolute;
  top: 22px;
}
.section-page__head--banner .breadcrumb svg {
  color: rgba(255, 255, 255, 0.8);
}
.section-page__head--banner .breadcrumb,
.section-page__head--banner .breadcrumb a,
.section-page__head--banner .breadcrumb [aria-current] {
  color: rgba(255, 255, 255, 0.92);
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.4);
}
.section-page__head--banner .section-page__title {
  max-width: 14ch;
  margin-bottom: 16px;
  font: var(--type-headline);
  color: #fff;
  text-shadow: 0 2px 18px rgba(0, 0, 0, 0.3);
}
.section-page__head--banner .section-page__intro {
  max-width: 34ch;
  font: var(--type-lead);
  color: rgba(255, 255, 255, 0.94);
  text-shadow: 0 1px 10px rgba(0, 0, 0, 0.35);
}
.section-page__banner-label {
  display: flex;
  align-items: center;
  gap: 18px;
  margin: 26px 0 0;
  font: var(--type-label);
  letter-spacing: 0.32em;
  text-transform: uppercase;
  color: #fff;
}
.section-page__banner-label::before {
  content: "";
  width: 48px;
  height: 1.5px;
  background: currentColor;
}
@media (max-width: 700px) {
  .section-page__head--banner {
    min-height: 470px;
    padding-bottom: 30px;
  }
  .section-page__banner-image {
    object-position: var(--pos-mobile);
  }
  .section-page__banner-shade {
    background:
      linear-gradient(90deg, rgba(18, 24, 30, 0.5) 0%, rgba(18, 24, 30, 0.15) 75%),
      linear-gradient(180deg, rgba(18, 24, 30, 0.45) 0%, rgba(18, 24, 30, 0.15) 35%, rgba(18, 24, 30, 0.5) 100%);
  }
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
.section-block__title {
  margin: 0 0 18px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-strong);
  font: var(--type-section);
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
  font: var(--type-card-title);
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
.activity__video {
  margin: 0 0 18px;
}
/* A link to a section (#nordic-skiing) stops below the sticky site header. */
.activity {
  scroll-margin-top: 96px;
}
.activity__text {
  max-width: 68ch;
  margin: 0 0 18px;
  font: 400 18px/1.6 var(--font-sans);
  color: var(--ink-soft);
}
.activity__cards {
  max-width: 920px;
  margin-bottom: 14px;
}
.activity__details {
  max-width: 68ch;
  margin: 0 0 18px;
  padding-left: 1.2em;
  font: 400 17px/1.6 var(--font-sans);
  color: var(--ink-soft);
}
.activity__details li + li {
  margin-top: 6px;
}
.activity__details li::marker {
  color: var(--green);
}
.activity__links {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 24px;
  margin: 0 0 8px;
}
.activity__links a {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--green);
  font: 600 17px/1.4 var(--font-sans);
}
.activity__source {
  max-width: 68ch;
  margin: 0 0 18px;
  color: var(--ink-soft);
  font: italic 400 14px/1.5 var(--font-sans);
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
