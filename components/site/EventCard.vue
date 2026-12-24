<template>
  <article :id="event.id" class="event-card">
    <DateBadge :date="event.date" />
    <div class="event-card__body">
      <h3 class="event-card__title">
        {{ event.title }}
        <SampleTag v-if="event.placeholder" />
      </h3>
      <p class="event-card__meta">
        <span v-if="event.schedule"><SiteIcon name="calendar" :size="16" /> {{ scheduleText(event) }}<span v-if="!event.onDay" class="event-card__next">&nbsp;(next: <time :datetime="event.date">{{ shortDate(event.date) }}</time>)</span></span>
        <span v-else><SiteIcon name="calendar" :size="16" /> <time :datetime="event.date">{{ longDate(event.date) }}</time><template v-if="event.endDate && event.endDate !== event.date"> – <time :datetime="event.endDate">{{ shortDate(event.endDate) }}</time></template></span>
        <span v-if="event.time"><SiteIcon name="clock" :size="16" /> {{ event.time }}</span>
        <!-- Where: the venue's address, linked to directions (adds the town when the address leaves it out). -->
        <span v-if="where"><SiteIcon name="map-pin" :size="16" /> <a :href="directionsUrl" target="_blank" rel="noopener">{{ where }}<span class="visually-hidden"> (directions, opens in a new tab)</span></a></span>
        <span v-if="distance" class="event-card__distance" title="Straight-line distance from the nearest point of Stoneham's town line">{{ distance }}</span>
      </p>
      <p v-if="event.description" class="event-card__text">{{ event.description }}</p>
      <ul class="event-card__tags" aria-label="Interests">
        <li v-for="tag in interestsOf(event)" :key="tag">{{ tag }}</li>
      </ul>
      <p v-if="(event.host && !hostInWhere) || event.cost" class="event-card__extra">
        <span v-if="event.host && !hostInWhere">Hosted by {{ event.host }}</span>
        <span v-if="event.cost">{{ event.cost }}</span>
        <a v-if="event.signUp" :href="event.signUp" target="_blank" rel="noopener">Sign up<span class="visually-hidden"> (opens in a new tab)</span></a>
      </p>
      <p v-if="event.source && event.source.url" class="event-card__source">
        <a :href="event.source.url" target="_blank" rel="noopener" :title="'Listed by ' + event.source.name">More details and tickets<span class="visually-hidden"> (opens the original listing in a new tab)</span></a>
      </p>
    </div>
  </article>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import DateBadge from "./DateBadge.vue";
import SampleTag from "./SampleTag.vue";
import { longDate, shortDate, scheduleText, interestsOf, distanceText } from "~/utils/events";

export default {
  name: "EventCard",
  components: { SiteIcon, DateBadge, SampleTag },
  props: { event: { type: Object, required: true } },
  computed: {
    where() {
      const e = this.event;
      const loc = (e.location || "").trim();
      let where = loc;
      if (loc && e.town && !e.placeholder && !loc.toLowerCase().includes(e.town.toLowerCase())) where = `${loc}, ${e.town}`;
      if (!loc) where = e.town || "";
      // Name the venue too when the address is only a street (the host is usually the venue).
      return this.hostInWhere ? `${e.host}, ${where}` : where;
    },
    hostInWhere() {
      const e = this.event;
      return Boolean(e.host && e.location && /^\d/.test(e.location.trim()) && !e.location.includes(e.host));
    },
    distance() {
      return distanceText(this.event);
    },
    directionsUrl() {
      const q = `${this.where}${this.event.placeholder ? ", Stoneham" : ""}, ME`;
      return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
    },
  },
  methods: { longDate, shortDate, scheduleText, interestsOf },
};
</script>

<style>
.event-card {
  display: flex;
  gap: 20px;
  padding: 20px;
  border-radius: var(--radius-lg);
  background: #fff;
  border: 1px solid var(--line);
  scroll-margin-top: 100px;
}
.event-card:target {
  outline: 3px solid var(--green);
  outline-offset: 2px;
}
.event-card__title {
  margin: 0 0 6px;
  font: var(--type-card-title);
}
.event-card__distance {
  font-weight: 600;
  color: var(--green);
}
.event-card__meta a {
  color: inherit;
  text-decoration: underline;
  text-decoration-color: var(--line-strong);
  text-underline-offset: 3px;
}
.event-card__meta a:hover {
  color: var(--green);
  text-decoration-color: currentColor;
}
.event-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  margin: 0 0 8px;
  font: 400 15px/1.4 var(--font-sans);
  color: var(--ink-soft);
}
.event-card__meta span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.event-card__meta .site-icon {
  color: var(--green);
}
.event-card__text {
  margin: 0;
  font: 400 16px/1.5 var(--font-sans);
  color: var(--ink-soft);
}
.event-card__next {
  display: inline;
}
.event-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
}
.event-card__tags li {
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--sage-tint);
  font: 600 12px/1.3 var(--font-sans);
  color: var(--sage-deep);
}
.event-card__extra {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 8px 0 0;
  font: 400 15px/1.4 var(--font-sans);
  color: var(--ink-soft);
}
.event-card__extra a {
  color: var(--green);
}
/* The event a link pointed to (/explore/events#<id>): outlined so it stands out among the day's events. */
.event-card--linked {
  outline: 3px solid var(--green);
  outline-offset: 4px;
  border-radius: 10px;
}
.event-card--linked:focus {
  outline: 3px solid var(--green);
}
.event-card__source {
  margin: 8px 0 0;
  font: var(--type-label);
}
.event-card__source a {
  color: var(--green);
}
@media (max-width: 480px) {
  .event-card {
    flex-direction: column;
    gap: 12px;
  }
}
</style>
