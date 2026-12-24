<template>
  <div class="ecal">
    <!-- Search and filters. Their state is kept in the address (?q=&interest=&town=&sort=&view=)
         so a filtered view can be shared or bookmarked. -->
    <form class="ecal__tools" role="search" @submit.prevent>
      <label class="ecal__search">
        <span class="visually-hidden">Search events</span>
        <SiteIcon name="search" :size="18" />
        <input v-model.trim="q" type="search" placeholder="Search events, places, hosts…" autocomplete="off" />
      </label>
      <label class="ecal__select">
        <span>Town</span>
        <select v-model="town">
          <option value="">All towns</option>
          <option v-for="t in towns" :key="t.value" :value="t.value">{{ t.label }} ({{ t.count }})</option>
        </select>
      </label>
      <label class="ecal__select">
        <span>Sort by</span>
        <select v-model="sort">
          <option value="date">Date</option>
          <option value="interest">Interest</option>
          <option value="town">Town</option>
          <option value="name">Name (A–Z)</option>
        </select>
      </label>
      <div class="ecal__views" role="group" aria-label="View">
        <button type="button" :aria-pressed="String(view === 'calendar')" @click="view = 'calendar'">
          <SiteIcon name="calendar" :size="16" /> Calendar
        </button>
        <button type="button" :aria-pressed="String(view === 'list')" @click="view = 'list'">
          <SiteIcon name="layout-grid" :size="16" /> List
        </button>
      </div>
    </form>

    <div class="ecal__interests" role="group" aria-label="Interests">
      <button type="button" class="ecal__chip" :aria-pressed="String(!interest)" @click="interest = ''">All interests</button>
      <button
        v-for="i in interests"
        :key="i.name"
        type="button"
        class="ecal__chip"
        :aria-pressed="String(interest === i.name)"
        :disabled="!i.count && interest !== i.name"
        @click="interest = interest === i.name ? '' : i.name"
      >
        {{ i.name }} <span class="ecal__count">{{ i.count }}</span>
      </button>
    </div>

    <p class="ecal__status" aria-live="polite">
      {{ filtered.length }} {{ filtered.length === 1 ? "event" : "events" }}<template v-if="filtersOn"> match</template>
      <button v-if="filtersOn" type="button" class="ecal__clear" @click="clear">Clear filters</button>
    </p>

    <!-- Month calendar -->
    <section v-if="view === 'calendar'" class="ecal__month" aria-label="Calendar">
      <div class="ecal__monthbar">
        <button type="button" class="ecal__nav ecal__nav--prev" :disabled="month <= firstMonth" aria-label="Previous month" @click="shiftMonth(-1)">
          <SiteIcon name="chevron-right" :size="20" />
        </button>
        <h3 class="ecal__monthname">{{ monthLabel }}</h3>
        <button type="button" class="ecal__nav" :disabled="month >= lastMonth" aria-label="Next month" @click="shiftMonth(1)">
          <SiteIcon name="chevron-right" :size="20" />
        </button>
      </div>
      <table class="ecal__grid">
        <thead>
          <tr>
            <th v-for="d in weekdays" :key="d.long" scope="col"><abbr :title="d.long">{{ d.short }}</abbr></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(week, wi) in weeks" :key="wi">
            <td
              v-for="cell in week"
              :key="cell.date"
              :class="{
                'is-out': !cell.inMonth,
                'is-past': cell.date < today,
                'is-today': cell.date === today,
                'is-selected': cell.date === selected,
              }"
            >
              <button
                type="button"
                class="ecal__day"
                :disabled="cell.date < today || !cell.items.length"
                :aria-pressed="String(cell.date === selected)"
                :aria-label="dayLabel(cell)"
                @click="selected = cell.date"
              >
                <span class="ecal__num">{{ cell.day }}</span>
                <span v-for="item in cell.items.slice(0, 3)" :key="item.event.id" class="ecal__item" aria-hidden="true">{{ item.event.title }}</span>
                <span v-if="cell.items.length > 3" class="ecal__more" aria-hidden="true">+{{ cell.items.length - 3 }} more</span>
                <span v-if="cell.items.length" class="ecal__dot" aria-hidden="true">{{ cell.items.length }}</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <div class="ecal__day-list">
        <h3 class="ecal__day-title">{{ selected ? longDate(selected) : "Pick a day" }}</h3>
        <ul v-if="selectedItems.length" class="ecal__cards">
          <li v-for="item in selectedItems" :key="item.event.id"><EventCard :event="item.shown" /></li>
        </ul>
        <p v-else class="ecal__empty">Nothing{{ filtersOn ? " that matches" : "" }} on this day. Pick another day with events.</p>
      </div>
    </section>

    <!-- List, grouped by the sort -->
    <section v-else class="ecal__list" aria-label="List of events">
      <div v-for="group in groups" :key="group.label" class="ecal__group">
        <h3 v-if="group.label" class="ecal__group-title">{{ group.label }} <span class="ecal__count">{{ group.items.length }}</span></h3>
        <ul class="ecal__cards">
          <li v-for="event in group.items" :key="event.id"><EventCard :event="event" /></li>
        </ul>
      </div>
      <p v-if="!filtered.length" class="ecal__empty">No events match. Try another search or clear the filters.</p>
    </section>
  </div>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import EventCard from "./EventCard.vue";
import {
  todayISO,
  longDate,
  upcomingEvents,
  occurrenceDates,
  startMinutes,
  interestsOf,
  townOf,
  AREA_TOWNS,
  INTEREST_NAMES,
} from "~/utils/events";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const OTHER = "other";

function addMonths(ym, n) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export default {
  name: "EventsCalendar",
  components: { SiteIcon, EventCard },
  props: { events: { type: Array, required: true } },
  data() {
    const today = todayISO();
    const query = (this.$route && this.$route.query) || {};
    const pick = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);
    return {
      today,
      q: typeof query.q === "string" ? query.q : "",
      interest: pick(query.interest, INTEREST_NAMES, ""),
      town: typeof query.town === "string" ? query.town : "",
      sort: pick(query.sort, ["date", "interest", "town", "name"], "date"),
      view: pick(query.view, ["calendar", "list"], "calendar"),
      month: today.slice(0, 7),
      selected: today,
      weekdays: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d) => ({ long: d, short: d.slice(0, 3) })),
    };
  },
  computed: {
    upcoming() {
      return this.events.filter((e) => (e.endDate || e.date) >= this.today);
    },
    filtersOn() {
      return !!(this.q || this.interest || this.town);
    },
    // Everything but the interest filter, so the interest buttons can show their counts.
    searched() {
      const words = this.q.toLowerCase().split(/\s+/).filter(Boolean);
      return this.upcoming.filter((e) => {
        if (this.town && this.townKey(e) !== this.town) return false;
        if (!words.length) return true;
        const text = [e.title, e.description, e.location, e.host, e.summary, townOf(e), ...interestsOf(e)].join(" ").toLowerCase();
        return words.every((w) => text.includes(w));
      });
    },
    filtered() {
      return this.interest ? this.searched.filter((e) => interestsOf(e).includes(this.interest)) : this.searched;
    },
    interests() {
      return INTEREST_NAMES.map((name) => ({ name, count: this.searched.filter((e) => interestsOf(e).includes(name)).length }));
    },
    towns() {
      const count = (key) => this.upcoming.filter((e) => this.townKey(e) === key).length;
      const list = AREA_TOWNS.map((t) => ({ value: t, label: t, count: count(t) }));
      list.push({ value: OTHER, label: "Other nearby towns", count: count(OTHER) });
      return list;
    },

    // ----- calendar -----
    byDay() {
      const map = {};
      for (const e of this.filtered) {
        for (const d of occurrenceDates(e, this.today)) (map[d] = map[d] || []).push({ event: e, shown: { ...e, date: d, onDay: true } });
      }
      for (const d of Object.keys(map)) map[d].sort((a, b) => startMinutes(a.event.time) - startMinutes(b.event.time) || a.event.title.localeCompare(b.event.title));
      return map;
    },
    firstMonth() {
      return this.today.slice(0, 7);
    },
    lastMonth() {
      const days = Object.keys(this.byDay).sort();
      const last = days.length ? days[days.length - 1].slice(0, 7) : this.firstMonth;
      return last < this.firstMonth ? this.firstMonth : last;
    },
    monthLabel() {
      const [y, m] = this.month.split("-").map(Number);
      return `${MONTH_NAMES[m - 1]} ${y}`;
    },
    weeks() {
      const [y, m] = this.month.split("-").map(Number);
      const first = new Date(Date.UTC(y, m - 1, 1));
      const start = new Date(Date.UTC(y, m - 1, 1 - first.getUTCDay()));
      const weeks = [];
      for (let w = 0; w < 6; w++) {
        const week = [];
        for (let i = 0; i < 7; i++) {
          const d = new Date(start.getTime() + (w * 7 + i) * 86400000);
          const iso = d.toISOString().slice(0, 10);
          week.push({ date: iso, day: d.getUTCDate(), inMonth: d.getUTCMonth() === m - 1, items: this.byDay[iso] || [] });
        }
        if (w >= 4 && !week.some((c) => c.inMonth)) break;
        if (week[6].date < this.today) continue; // weeks already over aren't worth the space
        weeks.push(week);
      }
      return weeks;
    },
    selectedItems() {
      return (this.selected && this.byDay[this.selected]) || [];
    },

    // ----- list -----
    groups() {
      const list = upcomingEvents(this.filtered); // each at its next date
      if (this.sort === "name") return [{ label: "", items: list.slice().sort((a, b) => a.title.localeCompare(b.title)) }];
      if (this.sort === "date") return this.groupBy(list, (e) => [e.date.slice(0, 7)], (k) => this.monthName(k));
      if (this.sort === "town") {
        const order = [...AREA_TOWNS, OTHER];
        return this.groupBy(list, (e) => [this.townKey(e)], (k) => (k === OTHER ? "Other nearby towns" : k), (a, b) => order.indexOf(a) - order.indexOf(b));
      }
      // By interest: an event shows under each of its interests.
      const pick = this.interest ? (e) => [this.interest] : (e) => interestsOf(e);
      return this.groupBy(list, pick, (k) => k, (a, b) => INTEREST_NAMES.indexOf(a) - INTEREST_NAMES.indexOf(b));
    },
  },
  watch: {
    q: "syncQuery",
    interest: "syncQuery",
    town: "syncQuery",
    sort(v) {
      if (v !== "date" && this.view === "calendar") this.view = "list"; // sorting is a list thing
      this.syncQuery();
    },
    view: "syncQuery",
    // A link to one event (/explore/events#<id>, from the home page or a topic page) while
    // already here.
    "$route.hash"() {
      this.openLinked();
    },
    // When filters change, keep a day with events selected in view.
    byDay() {
      if (!this.selected || !this.byDay[this.selected]) {
        const next = Object.keys(this.byDay).sort().find((d) => d >= this.today && d.slice(0, 7) >= this.month);
        if (next) {
          this.selected = next;
          this.month = next.slice(0, 7);
        }
      }
    },
  },
  mounted() {
    this.openLinked();
  },
  methods: {
    longDate,
    // Open the event named in the address (#<id>): pick its next day on the calendar (clearing
    // filters that hide it), then scroll its card into view, highlight it and move focus there.
    openLinked() {
      const id = this.$route && this.$route.hash ? decodeURIComponent(this.$route.hash.slice(1)) : "";
      if (!id || !this.events.some((e) => e.id === id)) return;
      const dayOf = () => Object.keys(this.byDay).sort().find((d) => this.byDay[d].some((i) => i.event.id === id));
      if (!dayOf() && this.filtersOn) this.clear();
      this.$nextTick(() => {
        const day = dayOf();
        if (this.view === "calendar" && day) {
          this.month = day.slice(0, 7);
          this.selected = day;
        }
        this.$nextTick(() => {
          const card = document.getElementById(id);
          if (!card) return;
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          card.classList.add("event-card--linked");
          card.setAttribute("tabindex", "-1");
          card.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
          card.focus({ preventScroll: true });
        });
      });
    },
    townKey(e) {
      const t = townOf(e);
      return AREA_TOWNS.includes(t) ? t : OTHER;
    },
    monthName(ym) {
      const [y, m] = ym.split("-").map(Number);
      return `${MONTH_NAMES[m - 1]} ${y}`;
    },
    groupBy(list, keysOf, label, order) {
      const map = new Map();
      for (const e of list) for (const k of keysOf(e)) (map.get(k) || map.set(k, []).get(k)).push(e);
      const keys = [...map.keys()];
      if (order) keys.sort(order);
      return keys.map((k) => ({ label: label(k), items: map.get(k) }));
    },
    shiftMonth(n) {
      this.month = addMonths(this.month, n);
      const days = Object.keys(this.byDay).sort().filter((d) => d.slice(0, 7) === this.month && d >= this.today);
      this.selected = days[0] || null;
    },
    dayLabel(cell) {
      const n = cell.items.length;
      return `${longDate(cell.date)}: ${n ? `${n} ${n === 1 ? "event" : "events"}` : "no events"}`;
    },
    clear() {
      this.q = "";
      this.interest = "";
      this.town = "";
    },
    syncQuery() {
      if (!this.$router) return;
      const query = {};
      if (this.q) query.q = this.q;
      if (this.interest) query.interest = this.interest;
      if (this.town) query.town = this.town;
      if (this.sort !== "date") query.sort = this.sort;
      if (this.view !== "calendar") query.view = this.view;
      this.$router.replace({ query }).catch(() => {});
    },
  },
};
</script>

<style>
.ecal__tools {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  align-items: flex-end;
  margin: 0 0 14px;
}
.ecal__search {
  flex: 1 1 260px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: #fff;
  color: var(--ink-soft);
}
.ecal__search:focus-within {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
.ecal__search input {
  flex: 1;
  min-width: 0;
  padding: 11px 0;
  border: 0;
  background: none;
  font: 400 16px/1.2 var(--font-sans);
  color: var(--ink);
  outline: none;
}
.ecal__select {
  display: grid;
  gap: 4px;
  font: var(--type-label);
  color: var(--ink-soft);
}
.ecal__select select {
  padding: 10px 12px;
  border: 1px solid var(--line-strong);
  border-radius: 10px;
  background: #fff;
  font: 400 15px/1.2 var(--font-sans);
  color: var(--ink);
}
.ecal__views {
  display: inline-flex;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  overflow: hidden;
  background: #fff;
}
.ecal__views button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 14px;
  border: 0;
  background: none;
  font: var(--type-label);
  color: var(--ink);
  cursor: pointer;
}
.ecal__views button[aria-pressed="true"] {
  background: var(--green);
  color: #fff;
}
.ecal__interests {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0 0 12px;
}
.ecal__chip {
  padding: 7px 12px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: #fff;
  font: var(--type-label);
  color: var(--ink);
  cursor: pointer;
}
.ecal__chip[aria-pressed="true"] {
  border-color: var(--green);
  background: var(--green);
  color: #fff;
}
.ecal__chip:disabled {
  opacity: 0.45;
  cursor: default;
}
.ecal__count {
  margin-left: 2px;
  font-weight: 400;
  opacity: 0.75;
}
.ecal__status {
  display: flex;
  gap: 12px;
  align-items: baseline;
  margin: 0 0 14px;
  font: 400 15px/1.4 var(--font-sans);
  color: var(--ink-soft);
}
.ecal__clear {
  padding: 0;
  border: 0;
  background: none;
  font: var(--type-label);
  color: var(--green);
  text-decoration: underline;
  cursor: pointer;
}
.ecal__monthbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 0 10px;
}
.ecal__monthname {
  margin: 0;
  font: var(--type-section);
  color: var(--ink);
}
.ecal__nav {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 1px solid var(--line-strong);
  border-radius: 50%;
  background: #fff;
  color: var(--ink);
  cursor: pointer;
}
.ecal__nav--prev .site-icon {
  transform: rotate(180deg);
}
.ecal__nav:disabled {
  opacity: 0.35;
  cursor: default;
}
.ecal__grid {
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 4px;
}
.ecal__grid th {
  padding: 4px 0;
  font: var(--type-label);
  color: var(--ink-soft);
}
.ecal__grid abbr {
  text-decoration: none;
}
.ecal__grid td {
  padding: 0;
  vertical-align: top;
}
.ecal__day {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 100%;
  min-height: 104px;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  text-align: left;
  color: var(--ink);
  cursor: pointer;
  overflow: hidden;
}
.ecal__day:disabled {
  cursor: default;
}
.is-out .ecal__day {
  background: transparent;
  border-color: transparent;
  opacity: 0.55;
}
.is-past .ecal__day {
  opacity: 0.4;
}
.is-today .ecal__num {
  display: inline-grid;
  place-items: center;
  min-width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--brass);
  color: #fff;
}
.is-selected .ecal__day {
  border-color: var(--green);
  box-shadow: inset 0 0 0 2px var(--green);
}
.ecal__num {
  font: 600 14px/24px var(--font-sans);
}
.ecal__item {
  display: block;
  padding: 2px 5px;
  border-radius: 5px;
  background: var(--sage-tint);
  font: 400 12px/1.3 var(--font-sans);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ecal__more {
  font: 600 12px/1.3 var(--font-sans);
  color: var(--green);
}
.ecal__dot {
  display: none;
}
.ecal__day-list {
  margin-top: 22px;
}
.ecal__day-title,
.ecal__group-title {
  margin: 0 0 12px;
  font: var(--type-section);
  color: var(--ink);
}
.ecal__group + .ecal__group {
  margin-top: 28px;
}
.ecal__cards {
  display: grid;
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.ecal__empty {
  color: var(--ink-soft);
}
@media (max-width: 760px) {
  .ecal__grid {
    border-spacing: 2px;
  }
  .ecal__day {
    min-height: 54px;
    align-items: center;
    padding: 4px 2px;
  }
  .ecal__item,
  .ecal__more {
    display: none;
  }
  .ecal__dot {
    display: inline-grid;
    place-items: center;
    min-width: 20px;
    height: 20px;
    padding: 0 4px;
    border-radius: 999px;
    background: var(--green);
    color: #fff;
    font: 600 11px/1 var(--font-sans);
  }
  .ecal__select {
    flex: 1 1 140px;
  }
}
</style>
