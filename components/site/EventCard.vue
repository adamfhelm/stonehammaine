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
        <span v-if="event.location"><SiteIcon name="map-pin" :size="16" /> {{ event.location }}</span>
      </p>
      <p v-if="event.description" class="event-card__text">{{ event.description }}</p>
      <ul class="event-card__tags" aria-label="Interests">
        <li v-for="tag in interestsOf(event)" :key="tag">{{ tag }}</li>
      </ul>
      <p v-if="event.host || event.cost" class="event-card__extra">
        <span v-if="event.host">Hosted by {{ event.host }}</span>
        <span v-if="event.cost">{{ event.cost }}</span>
        <a v-if="event.signUp" :href="event.signUp" target="_blank" rel="noopener">Sign up<span class="visually-hidden"> (opens in a new tab)</span></a>
      </p>
      <p v-if="event.source && event.source.url" class="event-card__source">
        <a :href="event.source.url" target="_blank" rel="noopener">Details from {{ event.source.name }}<span class="visually-hidden"> (opens in a new tab)</span></a>
      </p>
    </div>
  </article>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import DateBadge from "./DateBadge.vue";
import SampleTag from "./SampleTag.vue";
import { longDate, shortDate, scheduleText, interestsOf } from "~/utils/events";

export default {
  name: "EventCard",
  components: { SiteIcon, DateBadge, SampleTag },
  props: { event: { type: Object, required: true } },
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
