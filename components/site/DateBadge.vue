<template>
  <span class="date-badge" aria-hidden="true">
    <span class="date-badge__month">{{ month }}</span>
    <span class="date-badge__day">{{ day }}</span>
  </span>
</template>

<script>
import { monthAbbr, dayOfMonth } from "~/utils/events";

export default {
  name: "DateBadge",
  props: { date: { type: String, required: true } },
  computed: {
    month() {
      return monthAbbr(this.date).toUpperCase();
    },
    day() {
      return dayOfMonth(this.date);
    },
  },
};
</script>

<style>
.date-badge {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 70px;
  height: 60px;
  border-radius: 10px;
  background: var(--sand);
  color: var(--ink);
}
.date-badge__month {
  font: 600 13px/1 var(--font-sans);
  letter-spacing: 0.06em;
}
.date-badge__day {
  margin-top: 4px;
  font: 700 24px/1 var(--font-serif);
}
</style>
