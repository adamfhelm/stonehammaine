<template>
  <article :id="event.id" class="event-card">
    <DateBadge :date="event.date" />
    <div class="event-card__body">
      <h3 class="event-card__title">
        {{ event.title }}
        <SampleTag v-if="event.placeholder" />
      </h3>
      <p class="event-card__meta">
        <span><SiteIcon name="calendar" :size="16" /> <time :datetime="event.date">{{ longDate(event.date) }}</time></span>
        <span v-if="event.time"><SiteIcon name="clock" :size="16" /> {{ event.time }}</span>
        <span v-if="event.location"><SiteIcon name="map-pin" :size="16" /> {{ event.location }}</span>
      </p>
      <p v-if="event.description" class="event-card__text">{{ event.description }}</p>
    </div>
  </article>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import DateBadge from "./DateBadge.vue";
import SampleTag from "./SampleTag.vue";
import { longDate } from "~/utils/events";

export default {
  name: "EventCard",
  components: { SiteIcon, DateBadge, SampleTag },
  props: { event: { type: Object, required: true } },
  methods: { longDate },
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
  font: 700 20px/1.3 var(--font-serif);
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
@media (max-width: 480px) {
  .event-card {
    flex-direction: column;
    gap: 12px;
  }
}
</style>
