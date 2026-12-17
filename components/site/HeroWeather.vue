<template>
  <!-- Filled in the browser after the page loads; renders nothing until the forecast arrives
       (and nothing at all if the weather service can't be reached). -->
  <aside v-if="now" class="hero-weather" aria-labelledby="hero-weather-title">
    <h2 id="hero-weather-title" class="hero-weather__title">Stoneham forecast</h2>
    <div class="hero-weather__now">
      <SiteIcon :name="now.icon" :size="44" :stroke-width="1.75" class="hero-weather__now-icon" />
      <p class="hero-weather__now-text">
        <span class="hero-weather__temp">{{ now.temp }}°<span class="visually-hidden"> Fahrenheit</span></span>
        <span class="hero-weather__label">
          <strong>{{ now.name }}</strong>
          {{ now.short }}<template v-if="now.pop >= 20">, {{ now.pop }}% chance of precipitation</template>
        </span>
      </p>
    </div>
    <ul class="hero-weather__next">
      <li v-for="p in next" :key="p.start">
        <span class="hero-weather__next-name">{{ p.label }}</span>
        <SiteIcon :name="p.icon" :size="26" :stroke-width="1.75" />
        <span class="visually-hidden">{{ p.short }}{{ p.pop >= 20 ? `, ${p.pop}% chance of precipitation` : "" }},</span>
        <span class="hero-weather__next-temp">{{ p.temp }}°</span>
      </li>
    </ul>
    <a class="hero-weather__more" :href="moreUrl" target="_blank" rel="noopener">
      Full forecast<span class="visually-hidden"> from the National Weather Service (opens in a new tab)</span>
    </a>
  </aside>
</template>

<script>
// The latest National Weather Service forecast for Stoneham (api.weather.gov: free, no key).
// Fetched in the visitor's browser, kept for 30 minutes in localStorage so repeat visits don't
// call the service again, and refreshed on its own while the page stays open.
import SiteIcon from "./SiteIcon.vue";

const POINT = { lat: 44.2598, lng: -70.8445 }; // Keewaydin Lake, Stoneham
const CACHE_KEY = "stoneham-forecast-v1";
const FRESH_MS = 30 * 60 * 1000;

// NWS condition codes (from each period's icon URL) to our line icons.
function iconFor(period) {
  const day = period.isDaytime;
  const m = /\/(?:day|night)\/([a-z_]+)/.exec(period.icon || "");
  const code = m ? m[1] : "";
  if (/^tsra|tornado|hurricane|tropical_storm/.test(code)) return "cloud-lightning";
  if (/snow|sleet|fzra|blizzard/.test(code)) return "cloud-snow";
  if (/rain/.test(code)) return "cloud-rain";
  if (/fog|haze|smoke|dust/.test(code)) return "cloud-fog";
  if (/^wind_/.test(code)) return "wind";
  if (code === "ovc") return "cloud";
  if (code === "sct" || code === "bkn") return day ? "cloud-sun" : "cloud-moon";
  if (code === "skc" || code === "few" || code === "hot") return day ? "sun" : "moon";
  if (code === "cold") return "snowflake";
  // Unknown code: fall back on the words.
  const words = (period.shortForecast || "").toLowerCase();
  if (/thunder/.test(words)) return "cloud-lightning";
  if (/snow|sleet|freezing|flurr/.test(words)) return "cloud-snow";
  if (/rain|shower|drizzle/.test(words)) return "cloud-rain";
  if (/fog|haze|smoke/.test(words)) return "cloud-fog";
  if (/sunny|clear/.test(words)) return day ? "sun" : "moon";
  if (/partly|mostly/.test(words)) return day ? "cloud-sun" : "cloud-moon";
  return "cloud";
}

// "Thursday Night" -> "Thu night", "This Afternoon" -> "This afternoon".
function shortName(name) {
  return name
    .replace(/\b(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day\b/g, (d) => d.slice(0, 3))
    .replace(/ Night$/, " night")
    .replace(/^This (Afternoon|Morning|Evening)$/, (s) => s.charAt(0) + s.slice(1).toLowerCase());
}

function toPeriod(p) {
  return {
    start: p.startTime,
    name: p.name,
    label: shortName(p.name),
    temp: p.temperature,
    short: p.shortForecast,
    pop: (p.probabilityOfPrecipitation && p.probabilityOfPrecipitation.value) || 0,
    icon: iconFor(p),
  };
}

export default {
  name: "HeroWeather",
  components: { SiteIcon },
  data() {
    return { periods: [], moreUrl: `https://forecast.weather.gov/MapClick.php?lat=${POINT.lat}&lon=${POINT.lng}` };
  },
  computed: {
    now() {
      return this.periods[0] || null;
    },
    next() {
      return this.periods.slice(1, 4);
    },
  },
  mounted() {
    this.load();
    this.timer = setInterval(() => this.load(), FRESH_MS);
  },
  beforeDestroy() {
    clearInterval(this.timer);
  },
  methods: {
    async load() {
      const cached = this.readCache();
      if (cached && Date.now() - cached.at < FRESH_MS) {
        this.show(cached.periods);
        return;
      }
      if (cached) this.show(cached.periods); // show the older copy while fetching
      try {
        const forecastUrl = (cached && cached.forecastUrl) || (await this.lookupForecastUrl());
        let res = await fetch(forecastUrl, { headers: { Accept: "application/geo+json" } });
        // The service occasionally moves a grid: look the point up again once.
        if (res.status === 404 && cached && cached.forecastUrl) res = await fetch(await this.lookupForecastUrl());
        if (!res.ok) throw new Error(`forecast ${res.status}`);
        const data = await res.json();
        const periods = (data.properties && data.properties.periods) || [];
        if (!periods.length) throw new Error("no periods");
        this.show(periods);
        this.writeCache({ at: Date.now(), forecastUrl: res.url || forecastUrl, periods });
      } catch (e) {
        // Leave whatever is showing (or nothing). The forecast is a nice extra, not a must.
      }
    },
    async lookupForecastUrl() {
      const res = await fetch(`https://api.weather.gov/points/${POINT.lat},${POINT.lng}`, { headers: { Accept: "application/geo+json" } });
      if (!res.ok) throw new Error(`points ${res.status}`);
      return (await res.json()).properties.forecast;
    },
    show(periods) {
      // Skip periods that have already ended (an old cached copy).
      const now = Date.now();
      const current = periods.filter((p) => !p.endTime || new Date(p.endTime).getTime() > now);
      this.periods = current.slice(0, 4).map(toPeriod);
    },
    readCache() {
      try {
        return JSON.parse(localStorage.getItem(CACHE_KEY));
      } catch (e) {
        return null;
      }
    },
    writeCache(value) {
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(value));
      } catch (e) {
        /* private mode or full storage: just skip caching */
      }
    },
  },
};
</script>

<style>
.hero-weather {
  position: absolute;
  top: 24px;
  right: max(24px, calc((100vw - var(--max-wide)) / 2 + 24px));
  z-index: 1;
  width: 270px;
  padding: 14px 16px 12px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 14px;
  background: rgba(12, 20, 15, 0.58);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  color: #fff;
  font-family: var(--font-sans);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
  animation: hero-weather-in 0.4s ease-out;
}
@keyframes hero-weather-in {
  from {
    opacity: 0;
    transform: translateY(-6px);
  }
}
.hero-weather__title {
  margin: 0 0 8px;
  font: 600 12px/1.2 var(--font-sans);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.8);
}
.hero-weather__now {
  display: flex;
  align-items: center;
  gap: 12px;
}
.hero-weather__now-icon {
  flex: none;
}
.hero-weather__now-text {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
}
.hero-weather__temp {
  font: 700 34px/1 var(--font-sans);
}
.hero-weather__label {
  font-size: 14px;
  line-height: 1.3;
}
.hero-weather__label strong {
  display: block;
  font-weight: 600;
}
.hero-weather__next {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  margin: 12px 0 8px;
  padding: 10px 0 0;
  border-top: 1px solid rgba(255, 255, 255, 0.18);
  list-style: none;
}
.hero-weather__next li {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
}
.hero-weather__next-name {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.85);
}
.hero-weather__next-temp {
  font: 600 15px/1 var(--font-sans);
}
.hero-weather__more {
  display: inline-block;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.85);
}
.hero-weather__more:hover {
  color: #fff;
}
@media (max-width: 720px) {
  .hero-weather {
    top: 14px;
    right: 14px;
    width: auto;
    max-width: calc(100% - 28px);
    padding: 10px 12px;
  }
  /* On a phone: just now, no outlook row. */
  .hero-weather__next,
  .hero-weather__more,
  .hero-weather__title {
    display: none;
  }
  .hero-weather__now-icon {
    width: 32px;
    height: 32px;
  }
  .hero-weather__temp {
    font-size: 26px;
  }
  .hero-weather__label {
    font-size: 13px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .hero-weather {
    animation: none;
  }
}
</style>
