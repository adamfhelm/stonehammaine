<template>
  <div class="section-page">
    <header class="section-page__head">
      <div class="section-page__wrap">
        <h1 class="section-page__title">Search</h1>
        <form class="search-form" role="search" @submit.prevent>
          <label for="site-search" class="visually-hidden">Search pages, places, businesses and events</label>
          <SiteIcon name="search" :size="22" :stroke-width="2" class="search-form__icon" />
          <input
            id="site-search"
            ref="input"
            v-model="query"
            type="search"
            autocomplete="off"
            placeholder="Search trails, lakes, lodging, events…"
            aria-describedby="search-count"
          />
        </form>
      </div>
    </header>
    <div class="section-page__wrap section-page__content">
      <p id="search-count" class="search-count" aria-live="polite">{{ summary }}</p>
      <ul v-if="results.length" class="search-results">
        <li v-for="r in results" :key="r.type + r.href">
          <NuxtLink :to="r.href" class="search-result">
            <span class="search-result__type">{{ r.type }}</span>
            <strong>{{ r.title }}</strong>
            <span class="search-result__text">{{ r.text }}</span>
          </NuxtLink>
        </li>
      </ul>
    </div>
  </div>
</template>

<script>
import SiteIcon from "~/components/site/SiteIcon.vue";
import { pages, businesses, landmarks, events, seoHead, businessPath } from "~/utils/content";
import { upcomingEvents, shortDate } from "~/utils/events";

const BUSINESS_PAGES = { shop: "/local-businesses/shops", dining: "/eat-stay/dining", lodging: "/eat-stay/lodging", outfitter: "/things-to-do/lakes-paddling" };
const LANDMARK_PAGES = { summit: "/explore/landmarks", trail: "/things-to-do/hiking-trails", lake: "/things-to-do/lakes-paddling", scenic: "/explore/scenic-spots" };

function buildIndex() {
  return [
    ...Object.entries(pages).map(([href, p]) => ({ type: "Page", href, title: p.title, text: p.intro })),
    ...landmarks.map((l) => ({ type: "Place", href: `${LANDMARK_PAGES[l.category] || "/explore/landmarks"}#${l.id}`, title: l.name, text: l.description })),
    ...businesses.map((b) => ({ type: "Business", href: businessPath(b) || `${BUSINESS_PAGES[b.category] || "/local-businesses"}#${b.id}`, title: b.name, text: b.description })),
    ...upcomingEvents(events).map((e) => ({ type: "Event", href: `/events#${e.id}`, title: e.title, text: `${shortDate(e.date)} • ${e.location}` })),
  ];
}

export default {
  name: "SearchPage",
  components: { SiteIcon },
  layout: "site",
  data() {
    return { query: this.$route.query.q || "", index: buildIndex() };
  },
  computed: {
    results() {
      const terms = this.query.toLowerCase().split(/\s+/).filter(Boolean);
      if (!terms.length) return [];
      return this.index.filter((item) => {
        const hay = `${item.title} ${item.text}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    },
    summary() {
      if (!this.query.trim()) return "Type to search the site.";
      const n = this.results.length;
      return n === 0 ? `No results for “${this.query}”.` : `${n} result${n === 1 ? "" : "s"} for “${this.query}”.`;
    },
  },
  watch: {
    query(q) {
      this.$router.replace({ query: q ? { q } : {} }).catch(() => {});
    },
  },
  mounted() {
    this.$refs.input.focus();
  },
  head() {
    return { ...seoHead({ title: "Search", path: "/search" }), meta: [{ hid: "robots", name: "robots", content: "noindex" }] };
  },
};
</script>

<style>
.search-form {
  position: relative;
  max-width: 640px;
  margin-top: 8px;
}
.search-form__icon {
  position: absolute;
  left: 18px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--ink-soft);
}
.search-form input {
  width: 100%;
  height: 56px;
  padding: 0 20px 0 52px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: #fff;
  font: 400 18px/1 var(--font-sans);
  color: var(--ink);
}
.search-count {
  margin: 0 0 16px;
  color: var(--ink-soft);
}
.search-results {
  display: grid;
  gap: 10px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.search-result {
  display: block;
  padding: 16px 20px;
  border-radius: 12px;
  background: #fff;
  border: 1px solid var(--line);
  color: var(--ink) !important;
  text-decoration: none;
}
.search-result:hover {
  border-color: var(--green);
}
.search-result__type {
  display: block;
  font: 600 12px/1.2 var(--font-sans);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--green);
}
.search-result strong {
  display: block;
  margin: 4px 0;
  font: 700 18px/1.3 var(--font-serif);
}
.search-result__text {
  font: 400 15px/1.45 var(--font-sans);
  color: var(--ink-soft);
}
</style>
