<template>
  <section class="upcoming" aria-labelledby="upcoming-title">
    <div class="upcoming__head">
      <h2 id="upcoming-title" class="upcoming__title">
        <SiteIcon name="calendar" :size="34" :stroke-width="1.6" />
        Upcoming Events
      </h2>
      <NuxtLink to="/explore/events" class="text-link">
        View All Events <SiteIcon name="arrow-right" :size="16" :stroke-width="2" />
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
          <p class="upcoming__meta">
            {{ event.summary || event.location }}
            <span aria-hidden="true">•</span>
            <template v-if="event.schedule">{{ event.schedule }}</template>
            <time v-else :datetime="event.date">{{ shortDate(event.date) }}</time>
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
import { shortDate } from "~/utils/events";

export default {
  name: "UpcomingEvents",
  components: { SiteIcon, DateBadge, SampleTag },
  props: { events: { type: Array, required: true } },
  methods: { shortDate },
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
  align-items: center;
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
.upcoming__empty {
  padding: 20px 0;
  color: var(--ink-soft);
}
</style>
