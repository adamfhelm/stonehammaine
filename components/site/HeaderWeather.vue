<template>
  <!-- Filled in the browser once the forecast arrives; nothing shows if the service can't be reached. -->
  <div v-if="now" ref="root" class="header-weather" @keydown.esc="open && close(true)">
    <button
      ref="button"
      type="button"
      class="header-weather__button"
      aria-controls="header-weather-panel"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-label="`Stoneham weather: ${now.temp}°, ${now.short}. Show the forecast`"
      @click="toggle"
    >
      <SiteIcon :name="now.icon" :size="24" :stroke-width="1.9" />
      <span class="header-weather__temp" aria-hidden="true">{{ now.temp }}°</span>
    </button>

    <transition name="header-weather-pop">
      <section
        v-show="open"
        id="header-weather-panel"
        class="header-weather__panel"
        aria-labelledby="header-weather-title"
      >
        <div class="header-weather__head">
          <h2 id="header-weather-title" class="header-weather__title">Stoneham forecast</h2>
          <button type="button" class="header-weather__close" aria-label="Close the forecast" @click="close(true)">
            <SiteIcon name="x" :size="18" :stroke-width="2" />
          </button>
        </div>
        <div class="header-weather__now">
          <SiteIcon :name="now.icon" :size="42" :stroke-width="1.75" />
          <p class="header-weather__now-text">
            <span class="header-weather__big">{{ now.temp }}°<span class="visually-hidden"> Fahrenheit</span></span>
            <span class="header-weather__label">
              <strong>{{ now.name }}</strong>
              {{ now.short }}
            </span>
          </p>
        </div>
        <p v-if="now.form" class="header-weather__precip header-weather__precip--now">
          <SiteIcon name="droplet" :size="15" :stroke-width="2" />
          <span>
            <strong>{{ now.form }}</strong><template v-if="now.pop">, {{ now.pop }}% chance</template>
            <span class="header-weather__amount">{{ now.amount }}</span>
          </span>
        </p>
        <p class="header-weather__detail">{{ now.detail }}</p>

        <h3 class="header-weather__subtitle">Next 7 days</h3>
        <ul class="header-weather__days">
          <li v-for="p in later" :key="p.start" :class="{ 'is-night': !p.isDaytime }">
            <details>
              <summary>
                <span class="header-weather__day-name">{{ p.label }}</span>
                <SiteIcon :name="p.icon" :size="26" :stroke-width="1.75" />
                <span class="header-weather__day-temp">
                  {{ p.temp }}°<small>{{ p.isDaytime ? "high" : "low" }}</small>
                </span>
                <span class="header-weather__day-precip">
                  <template v-if="p.form">
                    <strong>{{ p.form }}</strong><template v-if="p.pop"> {{ p.pop }}%</template>
                    <span class="header-weather__amount">{{ p.amount }}</span>
                  </template>
                  <span v-else class="header-weather__dry">{{ p.short }}</span>
                </span>
              </summary>
              <p class="header-weather__detail">{{ p.detail }}</p>
            </details>
          </li>
        </ul>
        <template v-if="totals.length">
          <h3 class="header-weather__subtitle">Precipitation totals</h3>
          <table class="header-weather__totals">
            <tbody>
              <tr v-for="t in totals" :key="t.key" :class="{ 'is-total': t.total }">
                <th scope="row">{{ t.name }}</th>
                <td>{{ t.value }}</td>
              </tr>
            </tbody>
          </table>
        </template>
        <p class="header-weather__note">
          Tap a day for the details. Forecast and amounts for the next three days are from the
          National Weather Service office in Gray, Maine. Totals after that, and the 7-day total, are
          from the NWS Weather Prediction Center, given in its ranges. “Water” means rain plus
          melted snow and ice.
        </p>
        <a class="header-weather__more" :href="moreUrl" target="_blank" rel="noopener">
          Full forecast from the National Weather Service<span class="visually-hidden"> (opens in a new tab)</span>
        </a>
      </section>
    </transition>
  </div>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";
import { loadForecast, FRESH_MS, FULL_FORECAST_URL } from "~/utils/forecast";

export default {
  name: "HeaderWeather",
  components: { SiteIcon },
  data() {
    return { periods: [], totals: [], open: false, moreUrl: FULL_FORECAST_URL };
  },
  computed: {
    now() {
      return this.periods[0] || null;
    },
    later() {
      return this.periods.slice(1);
    },
  },
  watch: {
    $route() {
      this.close();
    },
  },
  mounted() {
    const load = () =>
      loadForecast(({ periods, totals }) => {
        this.periods = periods;
        this.totals = totals;
      });
    load();
    this.timer = setInterval(load, FRESH_MS);
    this.onDocClick = (e) => {
      if (this.open && this.$refs.root && !this.$refs.root.contains(e.target)) this.close();
    };
    document.addEventListener("click", this.onDocClick);
  },
  beforeDestroy() {
    clearInterval(this.timer);
    document.removeEventListener("click", this.onDocClick);
  },
  methods: {
    toggle() {
      this.open ? this.close() : (this.open = true);
    },
    close(focusButton) {
      this.open = false;
      if (focusButton && this.$refs.button) this.$refs.button.focus();
    },
  },
};
</script>

<style>
.header-weather {
  position: relative;
}
.header-weather__button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 44px;
  padding: 0 12px 0 10px;
  border: 0;
  border-radius: 999px;
  background: none;
  color: var(--ink);
  font: 600 16px/1 var(--font-sans);
  cursor: pointer;
}
.header-weather__button:hover,
.header-weather__button[aria-expanded="true"] {
  background: var(--green-tint);
  color: var(--green);
}
.header-weather__panel {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 60;
  width: 400px;
  max-height: calc(100vh - 110px);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 16px 18px 14px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--paper, #fff);
  color: var(--ink);
  font-family: var(--font-sans);
  box-shadow: 0 16px 40px rgba(20, 28, 22, 0.18);
}
.header-weather__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: -6px -6px 6px 0;
}
.header-weather__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 999px;
  background: none;
  color: var(--ink-soft);
  cursor: pointer;
}
.header-weather__close:hover {
  background: var(--green-tint);
  color: var(--green);
}
.header-weather__title {
  margin: 0;
  font: 600 12px/1.2 var(--font-sans);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-soft);
}
.header-weather__now {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--green);
}
.header-weather__now-text {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  color: var(--ink);
}
.header-weather__big {
  font: 700 32px/1 var(--font-sans);
}
.header-weather__label {
  font-size: 14px;
  line-height: 1.3;
}
.header-weather__label strong {
  display: block;
  font-weight: 600;
}
.header-weather__precip {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 10px 0 0;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--green-tint);
  font-size: 14px;
  line-height: 1.35;
}
.header-weather__precip .site-icon,
.header-weather__precip svg {
  flex: none;
  margin-top: 2px;
  color: var(--green);
}
.header-weather__amount {
  display: block;
  color: var(--ink-soft);
  font-size: 13px;
}
.header-weather__detail {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--ink-soft);
}
.header-weather__subtitle {
  margin: 16px 0 4px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  font: 600 12px/1.2 var(--font-sans);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-soft);
}
.header-weather__days {
  margin: 0;
  padding: 0;
  list-style: none;
}
.header-weather__days li + li {
  border-top: 1px solid var(--line);
}
.header-weather__days li.is-night {
  background: rgba(20, 28, 22, 0.03);
}
.header-weather__days summary {
  display: grid;
  grid-template-columns: 76px 28px 50px 1fr;
  align-items: center;
  gap: 8px;
  padding: 8px 4px;
  cursor: pointer;
  list-style: none;
  font-size: 14px;
  line-height: 1.3;
}
.header-weather__days summary::-webkit-details-marker {
  display: none;
}
.header-weather__days summary:hover {
  background: var(--green-tint);
}
.header-weather__days summary > svg {
  color: var(--green);
}
.header-weather__day-name {
  font-weight: 600;
}
.is-night .header-weather__day-name {
  font-weight: 400;
  color: var(--ink-soft);
}
.header-weather__day-temp {
  font: 600 16px/1 var(--font-sans);
}
.header-weather__day-temp small {
  display: block;
  margin-top: 2px;
  font: 400 11px/1 var(--font-sans);
  color: var(--ink-soft);
}
.header-weather__dry {
  color: var(--ink-soft);
}
.header-weather__days details .header-weather__detail {
  margin: 0;
  padding: 0 6px 10px;
}
.header-weather__totals {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  line-height: 1.35;
}
.header-weather__totals th,
.header-weather__totals td {
  padding: 6px 4px;
  border-top: 1px solid var(--line);
  vertical-align: top;
  text-align: left;
}
.header-weather__totals tr:first-child th,
.header-weather__totals tr:first-child td {
  border-top: 0;
}
.header-weather__totals th {
  font-weight: 400;
  color: var(--ink-soft);
}
.header-weather__totals td {
  font-weight: 600;
  text-align: right;
  white-space: nowrap;
}
.header-weather__totals tr.is-total th,
.header-weather__totals tr.is-total td {
  font-weight: 700;
  color: var(--ink);
  border-top: 2px solid var(--line);
}
.header-weather__note {
  margin: 8px 0 10px;
  font-size: 12px;
  color: var(--ink-soft);
}
.header-weather__more {
  font-size: 13px;
  color: var(--green);
}
.header-weather-pop-enter-active,
.header-weather-pop-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.header-weather-pop-enter,
.header-weather-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
@media (max-width: 520px) {
  .header-weather__button {
    padding: 0 8px;
    gap: 4px;
    font-size: 15px;
  }
  .header-weather__panel {
    position: fixed;
    top: 74px;
    left: 8px;
    right: 8px;
    width: auto;
    max-height: calc(100vh - 86px);
    max-height: calc(100dvh - 86px);
    padding: 14px 12px 12px;
  }
  .header-weather__days summary {
    grid-template-columns: 64px 26px 44px 1fr;
    gap: 6px;
    font-size: 13.5px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .header-weather-pop-enter-active,
  .header-weather-pop-leave-active {
    transition: none;
  }
}
</style>
