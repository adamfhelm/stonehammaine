<template>
  <!-- A short list of upcoming events as date rows, with a link to the full calendar. Used on the
       home page and, with `columns`, at the foot of topic pages (Winter Activities). -->
  <section class="upcoming" :class="{ 'upcoming--columns': columns }" :aria-labelledby="headingId">
    <div class="upcoming__head">
      <h2 :id="headingId" class="upcoming__title">
        <SiteIcon name="calendar" :size="columns ? 28 : 34" :stroke-width="1.6" />
        {{ title }}
      </h2>
      <NuxtLink :to="moreHref" class="text-link upcoming__more">
        {{ moreLabel }} <SiteIcon name="arrow-right" :size="16" :stroke-width="2" />
      </NuxtLink>
    </div>
    <ul v-if="events.length" class="upcoming__list">
      <li v-for="event in events" :key="event.id" class="upcoming__row">
        <DateBadge :date="event.date" />
        <div>
          <h3 class="upcoming__name">
            <NuxtLink :to="'/explore/events#' + event.id">{{ event.title }}</NuxtLink>
            <SampleTag v-if="event.placeholder" />
          </h3>
          <!-- When and where: the date is already in the badge, so the line gives the time (or how
               often it repeats), the venue and town, and how far it is from Stoneham. -->
          <p class="upcoming__meta">
            <template v-for="(part, i) in metaParts(event)"><span v-if="i" :key="'s' + i" aria-hidden="true">•</span>{{ part }}</template>
          </p>
        </div>
      </li>
    </ul>
    <p v-else class="upcoming__empty">No upcoming events are listed yet. Check back soon.</p>
  </section>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import DateBadge from "./DateBadge.vue";
import SampleTag from "./SampleTag.vue";
import { distanceText } from "~/utils/events";

export default {
  name: "UpcomingEvents",
  components: { SiteIcon, DateBadge, SampleTag },
  props: {
    events: { type: Array, required: true },
    title: { type: String, default: "Upcoming Events" },
    moreLabel: { type: String, default: "View All Events" },
    moreHref: { type: String, default: "/explore/events" },
    headingId: { type: String, default: "upcoming-title" },
    // Two columns of rows on wide screens, for a full-width section.
    columns: { type: Boolean, default: false },
  },
  methods: {
    metaParts(e) {
      const when = e.schedule || e.time;
      const venue = e.host && e.town && !e.host.includes(e.town) ? `${e.host}, ${e.town}` : e.host || e.town || e.location;
      return [when, venue, distanceText(e)].filter(Boolean);
    },
  },
};
</script>

<style>
.upcoming__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line-strong);
}
.upcoming__title {
  display: flex;
  align-items: center;
  gap: 14px;
  margin: 0;
  font: var(--type-section);
  color: var(--ink);
}
.upcoming__title .site-icon {
  color: var(--green);
}
.upcoming__list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.upcoming__row {
  display: flex;
  align-items: flex-start; /* badge lines up with the title when it wraps */
  gap: 22px;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
}
.upcoming__name {
  margin: 0 0 4px;
  font: var(--type-card-title);
}
.upcoming__name a {
  color: var(--ink);
  text-decoration: none;
}
.upcoming__name a:hover {
  color: var(--green);
  text-decoration: underline;
}
.upcoming__meta {
  margin: 0;
  font: 400 16px/1.4 var(--font-sans);
  color: var(--ink-soft);
}
.upcoming__meta span {
  margin: 0 4px;
}
/* Full-width version: two columns of rows on wide screens, so six events take three rows. */
.upcoming--columns .upcoming__title {
  font: var(--type-section);
}
@media (min-width: 900px) {
  .upcoming--columns .upcoming__list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 48px;
  }
}
.upcoming__more {
  white-space: nowrap;
}
.upcoming__empty {
  padding: 20px 0;
  color: var(--ink-soft);
}
</style>
