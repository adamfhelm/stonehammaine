<template>
  <!-- Things to Do by season (page.seasons in content/pages.json): a row of links to each season,
       then a section per season with what to do, places (photo stories, shown with a photo taken in
       that season), that season's upcoming events and links to the topic pages. -->
  <div class="seasons">
    <nav class="seasons__jump" aria-label="Seasons">
      <a v-for="s in ordered" :key="s.id" :href="'#' + s.id" class="seasons__jump-link" :class="{ 'is-now': s.id === nowId }">
        {{ s.title }}<span v-if="s.id === nowId" class="seasons__now">Now</span>
      </a>
    </nav>

    <section
      v-for="s in resolved"
      :id="s.id"
      :key="s.id"
      class="season"
      :class="'season--' + s.id"
      :aria-labelledby="s.id + '-heading'"
    >
      <header class="season__head">
        <h2 :id="s.id + '-heading'" class="season__title">
          {{ s.title }}
          <span v-if="s.id === nowId" class="seasons__now">Now</span>
        </h2>
        <p class="season__range">{{ s.range }}</p>
      </header>
      <p class="season__text">{{ s.text }}</p>

      <ul class="season__cards" :style="{ '--cols': Math.min(Math.max(s.cards.length, 4), 5) }">
        <li v-for="card in s.cards" :key="card.key">
          <NuxtLink :to="card.href" class="season-card">
            <img
              class="season-card__image"
              :src="mediaUrl(card.photo.src)"
              :alt="card.photo.alt"
              :style="card.photo.position ? { objectPosition: card.photo.position } : null"
              width="640"
              height="480"
              loading="lazy"
              decoding="async"
            />
            <span class="season-card__name">{{ card.title }}</span>
            <span class="visually-hidden"> (see it on the map)</span>
          </NuxtLink>
        </li>
      </ul>

      <div v-if="s.events.length" class="season__events">
        <h3 class="season__subhead">Coming up this {{ s.title.toLowerCase() }}</h3>
        <ul class="event-list">
          <li v-for="event in s.events" :key="event.id"><EventCard :event="event" /></li>
        </ul>
      </div>

      <p v-if="s.links && s.links.length" class="season__links">
        <NuxtLink v-for="l in s.links" :key="l.href" :to="l.href">
          {{ l.label }}
          <SiteIcon name="arrow-right" :size="17" :stroke-width="2" />
        </NuxtLink>
      </p>
    </section>
  </div>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import EventCard from "./EventCard.vue";
import stories from "~/content/photo-stories.json";
import landmarks from "~/content/landmarks.json";
import { events, mediaUrl } from "~/utils/content";
import { upcomingEvents } from "~/utils/events";
import { exploreHref } from "~/utils/explore-links";

const monthOf = (iso) => Number(String(iso || "").slice(5, 7));

export default {
  name: "SeasonGuide",
  components: { SiteIcon, EventCard },
  props: { seasons: { type: Array, required: true } },
  // The season it is now, worked out when the page is rendered and checked again in the browser
  // (mounted), so a page built ahead of time still leads with the right season.
  data() {
    return { nowId: this.seasonFor(new Date()) };
  },
  computed: {
    // The current season first, then the rest in calendar order (in December: Winter, Spring,
    // Summer, Fall).
    ordered() {
      const i = this.seasons.findIndex((s) => s.id === this.nowId);
      return i > 0 ? [...this.seasons.slice(i), ...this.seasons.slice(0, i)] : this.seasons;
    },
    resolved() {
      const upcoming = upcomingEvents(events);
      return this.ordered.map((s) => ({
        ...s,
        cards: (s.cards || []).map((c, i) => this.card(c, s, i)).filter(Boolean),
        events: upcoming.filter((e) => s.months.includes(monthOf(e.date))),
      }));
    },
  },
  mounted() {
    this.nowId = this.seasonFor(new Date());
  },
  methods: {
    mediaUrl,
    seasonFor(date) {
      const m = date.getMonth() + 1;
      const now = this.seasons.find((s) => s.months.includes(m));
      return now ? now.id : null;
    },
    // A card for a photo story: the named photo, or else one taken in this season, or its first.
    card(c, season, i) {
      // A card written out in full: { title, href, image: { src, alt, position? } }.
      if (c.image) return { key: `${c.href}-${i}`, title: c.title, photo: c.image, href: c.href };
      const story = stories.find((s) => s.id === c.story);
      if (!story) return null;
      const landmark = landmarks.find((l) => l.id === story.id);
      const photo =
        (c.photo && story.photos.find((p) => p.name === c.photo)) ||
        story.photos.find((p) => season.months.includes(monthOf(p.taken))) ||
        story.photos[0];
      return {
        key: `${c.story}-${i}`,
        title: c.title || (landmark && landmark.name) || story.title,
        photo,
        href: exploreHref({ id: story.id, category: landmark && landmark.category }) || "/explore",
      };
    },
  },
};
</script>

<style>
.seasons__jump {
  position: sticky;
  top: calc(var(--header-h, 72px) + 8px);
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0 0 36px;
}
.seasons__jump-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 18px;
  border: 1px solid var(--line, #e4dfd3);
  border-radius: 999px;
  background: #fff;
  color: var(--ink);
  font: 600 16px/1.2 var(--font-sans);
  text-decoration: none;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}
.seasons__jump-link:hover {
  border-color: var(--green);
  color: var(--green);
}
.seasons__jump-link.is-now {
  border-color: var(--green);
}
.seasons__jump-link:focus-visible {
  outline: 3px solid var(--green);
  outline-offset: 2px;
}
.seasons__now {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--green);
  color: #fff;
  font: 700 11px/1.4 var(--font-sans);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  vertical-align: middle;
}
.season {
  margin: 0 0 56px;
  padding-top: 28px;
  border-top: 1px solid var(--line, #e4dfd3);
  scroll-margin-top: calc(var(--header-h, 72px) + 72px);
}
.season__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 18px;
  margin-bottom: 8px;
}
.season__title {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0;
  font: 600 clamp(2rem, 3.2vw, 2.6rem)/1.1 var(--font-display);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.season__range {
  margin: 0;
  color: var(--ink-soft);
  font: 600 14px/1.4 var(--font-sans);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.season__text {
  max-width: 68ch;
  margin: 0 0 20px;
  color: var(--ink-soft);
  font: 400 18px/1.6 var(--font-sans);
}
.season__cards {
  display: grid;
  grid-template-columns: repeat(var(--cols, 4), 1fr);
  gap: 14px;
  margin: 0 0 22px;
  padding: 0;
  list-style: none;
}
.season-card {
  position: relative;
  display: block;
  overflow: hidden;
  border-radius: 12px;
  background: var(--line);
  color: #fff;
  text-decoration: none;
}
.season-card__image {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  transition: transform 0.3s ease;
}
.season-card::after {
  content: "";
  position: absolute;
  inset: 45% 0 0;
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.65));
  pointer-events: none;
}
.season-card__name {
  position: absolute;
  z-index: 1;
  left: 14px;
  right: 14px;
  bottom: 12px;
  font: 700 17px/1.25 var(--font-serif);
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
}
.season-card:hover .season-card__image {
  transform: scale(1.04);
}
.season-card:focus-visible {
  outline: 3px solid var(--green);
  outline-offset: 3px;
}
.season__subhead {
  margin: 0 0 12px;
  font: 700 18px/1.3 var(--font-serif);
}
.season__events {
  margin-bottom: 18px;
}
.season__links {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 28px;
  margin: 0;
}
.season__links a {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--green);
  font: 600 17px/1.4 var(--font-sans);
}
@media (max-width: 900px) {
  .season__cards {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 600px) {
  .seasons__jump {
    gap: 6px;
  }
  .seasons__jump-link {
    padding: 7px 13px;
    font-size: 15px;
  }
  .season__cards {
    gap: 10px;
  }
  .season-card__name {
    left: 10px;
    right: 10px;
    bottom: 9px;
    font-size: 15px;
  }
  .season__text {
    font-size: 17px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .season-card__image {
    transition: none;
  }
}
</style>
