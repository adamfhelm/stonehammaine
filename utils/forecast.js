// The latest National Weather Service forecast for Stoneham (api.weather.gov: free, no key).
// Fetched in the visitor's browser and kept for 30 minutes in localStorage, so moving between
// pages or coming back later doesn't call the service again. Browser only.
//
// Two NWS feeds are combined:
//  - the 7-day forecast: twelve-hour periods with temperature, words and detailed text;
//  - the grid data behind it: hour-by-hour precipitation type and the expected amounts of
//    water, snow and ice. The Gray, Maine office (GYX) forecasts amounts about three days out;
//  - beyond that, the NWS Weather Prediction Center's precipitation totals (days 1, 2, 3, 4-5,
//    6-7 and the 7-day total), read for this point from NOAA's public map service. Those come
//    in bands (0.5 to 0.75 in, ...), so they are shown as ranges.

export const POINT = { lat: 44.2598, lng: -70.8445 }; // Keewaydin Lake, Stoneham
export const FRESH_MS = 30 * 60 * 1000;
export const FULL_FORECAST_URL = `https://forecast.weather.gov/MapClick.php?lat=${POINT.lat}&lon=${POINT.lng}`;
const CACHE_KEY = "stoneham-forecast-v3";
const MAX_PERIODS = 14; // 7 days and nights
const MM_PER_INCH = 25.4;
const HEADERS = { Accept: "application/geo+json" };
const ZONE = "America/New_York";
const WPC_URL =
  "https://mapservices.weather.noaa.gov/vector/rest/services/precip/wpc_qpf/MapServer/identify" +
  `?geometry=${POINT.lng},${POINT.lat}&geometryType=esriGeometryPoint&sr=4326&layers=all:1,2,3,4,5,11` +
  "&tolerance=0&mapExtent=-71.5,43.5,-70,45&imageDisplay=100,100,96&returnGeometry=false&f=json";
// Map layer -> block of the WPC forecast, as hours from the start of day 1 (00Z).
const WPC_BLOCKS = {
  1: { from: 0, to: 24, name: "Day 1" },
  2: { from: 24, to: 48, name: "Day 2" },
  3: { from: 48, to: 72, name: "Day 3" },
  4: { from: 72, to: 120, name: "Days 4–5" },
  5: { from: 120, to: 168, name: "Days 6–7" },
  11: { from: 0, to: 168, name: "7-day total", total: true },
};
// The WPC contour levels, in inches: a value means "at least this, under the next one".
const WPC_BANDS = [0.01, 0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 7, 10, 15, 20];
const HOUR = 3600 * 1000;

// NWS condition codes (from each period's icon URL) to our line icons.
export function iconFor(period) {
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

/* ---------- grid data: "2026-12-21T12:00:00+00:00/PT6H" style intervals ---------- */

function parseInterval(validTime) {
  const [startText, duration] = validTime.split("/");
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(duration || "");
  if (!m) return null;
  const ms = (((+m[1] || 0) * 24 + (+m[2] || 0)) * 60 + (+m[3] || 0)) * 60 * 1000;
  const start = new Date(startText).getTime();
  return { start, end: start + ms };
}

// Keep only what the panel needs from the (large) grid response, so it fits in localStorage.
function slimGrid(props) {
  const series = (key) =>
    ((props[key] && props[key].values) || [])
      .map((v) => {
        const t = parseInterval(v.validTime);
        return t && { s: t.start, e: t.end, v: v.value };
      })
      .filter(Boolean);
  const weather = ((props.weather && props.weather.values) || [])
    .map((v) => {
      const t = parseInterval(v.validTime);
      const kinds = (v.value || []).filter((w) => w.weather && w.coverage).map((w) => w.weather);
      return t && kinds.length && { s: t.start, e: t.end, v: kinds };
    })
    .filter(Boolean);
  return {
    water: series("quantitativePrecipitation"),
    snow: series("snowfallAmount"),
    ice: series("iceAccumulation"),
    weather,
  };
}

// Sum a series over [start, end), sharing each value out by how much of it overlaps.
// Returns null if the series doesn't reach the end of the period (not forecast that far).
function sumOver(series, start, end) {
  if (!series || !series.length || series[series.length - 1].e < end) return null;
  let total = 0;
  for (const x of series) {
    const overlap = Math.min(end, x.e) - Math.max(start, x.s);
    if (overlap > 0 && x.v) total += (x.v * overlap) / (x.e - x.s);
  }
  return total / MM_PER_INCH;
}

const KIND_NAMES = {
  snow: "snow",
  snow_showers: "snow",
  blowing_snow: "snow",
  rain: "rain",
  rain_showers: "rain",
  drizzle: "drizzle",
  freezing_rain: "freezing rain",
  freezing_drizzle: "freezing drizzle",
  freezing_spray: "freezing spray",
  ice_pellets: "sleet",
  sleet: "sleet",
  hail: "hail",
  thunderstorms: "thunderstorms",
};
const KIND_ORDER = ["snow", "sleet", "freezing rain", "freezing drizzle", "rain", "drizzle", "hail", "thunderstorms", "freezing spray"];

// "Rain and snow", "Snow, sleet and freezing rain"
function formOf(grid, start, end) {
  const found = new Set();
  for (const w of (grid && grid.weather) || []) {
    if (w.s < end && w.e > start) w.v.forEach((k) => KIND_NAMES[k] && found.add(KIND_NAMES[k]));
  }
  const list = KIND_ORDER.filter((k) => found.has(k));
  if (!list.length) return "";
  const text = list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function roundTo(x, step) {
  return Math.round(x / step) * step;
}
function inches(x, step) {
  const r = roundTo(x, step);
  return `${r.toFixed(step < 0.1 ? 2 : 1).replace(/\.?0+$/, "") || "0"} in`;
}

// The amounts line, e.g. "About 2.5 in of snow · 0.24 in of water".
function amountsOf(grid, start, end, frozen) {
  if (!grid) return { known: false };
  const water = sumOver(grid.water, start, end);
  if (water === null) return { known: false };
  const snow = sumOver(grid.snow, start, end) || 0;
  const ice = sumOver(grid.ice, start, end) || 0;
  const parts = [];
  if (snow >= 0.05) parts.push(snow < 0.5 ? "Under ½ in of snow" : `About ${inches(snow, snow < 3 ? 0.5 : 1)} of snow`);
  if (ice >= 0.02) parts.push(`${inches(ice, 0.01)} of ice`);
  // Total water: plain rain, or rain and melted snow and ice together.
  if (water >= 0.01) {
    const mixed = frozen || snow >= 0.05 || ice >= 0.02;
    parts.push(mixed ? `${inches(water, 0.01)} of water when melted` : `${inches(water, 0.01)} of rain`);
  }
  return { known: true, text: parts.join(" · "), water, snow, ice };
}

/* ---------- WPC totals ---------- */

function utc(text) {
  // "2026-12-24 00:00:00" (UTC) -> ms
  return text ? Date.parse(text.replace(" ", "T") + "Z") : NaN;
}

// The identify result -> { issued, blocks: [{ name, s, e, low, high, total }] }. A block with
// no shape at this point means less than 0.01 in.
function slimTotals(json) {
  const found = {};
  for (const r of (json && json.results) || []) {
    const a = r.attributes || {};
    const qpf = parseFloat(a.QPF != null ? a.QPF : a.qpf);
    const s = utc(a["Start Time"] || a.start_time);
    if (WPC_BLOCKS[r.layerId] && !isNaN(qpf) && !isNaN(s)) {
      found[r.layerId] = { qpf, s, issued: a["Issue Time"] || a.issue_time };
    }
  }
  // Day 1 starts at 00Z: work it out from any block that came back.
  let base = NaN;
  for (const id of Object.keys(found)) {
    base = found[id].s - WPC_BLOCKS[id].from * HOUR;
    break;
  }
  if (isNaN(base)) return null;
  const blocks = Object.keys(WPC_BLOCKS).map((id) => {
    const b = WPC_BLOCKS[id];
    const qpf = found[id] ? found[id].qpf : 0;
    const i = WPC_BANDS.indexOf(qpf);
    return {
      name: b.name,
      total: !!b.total,
      s: base + b.from * HOUR,
      e: base + b.to * HOUR,
      low: qpf,
      high: i >= 0 && i + 1 < WPC_BANDS.length ? WPC_BANDS[i + 1] : null,
    };
  });
  const issued = Object.values(found).map((f) => f.issued).filter(Boolean).sort().pop();
  return { issued: issued ? utc(issued) : null, blocks };
}

function rangeText(b) {
  if (!b.low) return "Under 0.01 in";
  if (b.low === 0.01) return "Under 0.1 in";
  return b.high ? `${b.low} to ${b.high} in` : `${b.low} in or more`;
}

const when = (ms) =>
  new Intl.DateTimeFormat("en-US", { timeZone: ZONE, weekday: "short", hour: "numeric" })
    .format(new Date(ms))
    .replace(",", "")
    .replace(/ ([AP])M$/, (m, x) => ` ${x.toLowerCase()}m`);
const dateOf = (ms) =>
  new Intl.DateTimeFormat("en-US", { timeZone: ZONE, month: "short", day: "numeric" }).format(new Date(ms));

function spanText(s, e) {
  return `${when(s)} to ${when(e)}`;
}

// The WPC block a period falls in most (not the 7-day total).
function wpcBlockFor(totals, start, end) {
  if (!totals) return null;
  let best = null;
  let bestOverlap = 0;
  for (const b of totals.blocks) {
    if (b.total) continue;
    const overlap = Math.min(end, b.e) - Math.max(start, b.s);
    if (overlap > bestOverlap) {
      best = b;
      bestOverlap = overlap;
    }
  }
  return best;
}

function toPeriod(p, grid, totals) {
  const start = new Date(p.startTime).getTime();
  const end = new Date(p.endTime).getTime();
  const pop = (p.probabilityOfPrecipitation && p.probabilityOfPrecipitation.value) || 0;
  const form = formOf(grid, start, end);
  const amounts = amountsOf(grid, start, end, /snow|sleet|freezing|hail/i.test(form));
  // Worth a line when there's a real chance of it, or a measurable amount is expected.
  const block = amounts.known ? null : wpcBlockFor(totals, start, end);
  const wet =
    pop >= 20 || (amounts.known && (amounts.water >= 0.03 || amounts.snow >= 0.25));
  let amount = "";
  let source = "";
  if (wet && amounts.known) {
    amount = amounts.text || "Little or none";
    source = "gray";
  } else if (wet && block) {
    // Past Gray's amounts: the NWS total for the day (or 2 days) this period falls in.
    amount = `${rangeText(block)} of ${/snow|sleet|freezing|hail/i.test(form) ? "water (melted)" : "rain"} in the ${(block.e - block.s) / HOUR} hours ${spanText(block.s, block.e)}`;
    source = "wpc";
  } else if (wet) {
    amount = "Amount not available";
  }
  const fallback = amounts.known && amounts.snow >= 0.05 ? "Snow" : "Precipitation";
  return {
    start: p.startTime,
    name: p.name,
    label: shortName(p.name),
    isDaytime: p.isDaytime,
    temp: p.temperature,
    short: p.shortForecast,
    detail: p.detailedForecast,
    pop,
    icon: iconFor(p),
    // Precipitation: what form it takes and how much, when there's a real chance of it.
    form: wet ? form || fallback : "",
    amount,
    source,
  };
}

// The precipitation totals table: Gray's snow and water for as far as it goes, then each
// WPC block that hasn't ended, and the 7-day total.
function totalsOf(cached, now) {
  const rows = [];
  const g = cached.grid;
  if (g && g.water && g.water.length) {
    const end = g.water[g.water.length - 1].e;
    const water = sumOver(g.water, now, end) || 0;
    const snow = sumOver(g.snow, now, end) || 0;
    const ice = sumOver(g.ice, now, end) || 0;
    const parts = [];
    if (snow >= 0.05) parts.push(`${inches(snow, snow < 3 ? 0.5 : 1)} snow`);
    if (ice >= 0.02) parts.push(`${inches(ice, 0.01)} ice`);
    parts.push(`${inches(water, 0.01)} water`);
    rows.push({ key: "gray", name: `Now to ${when(end)}`, value: parts.join(" · "), source: "NWS Gray" });
  }
  const t = cached.totals;
  if (t) {
    for (const b of t.blocks) {
      if (b.e <= now) continue;
      rows.push({
        key: b.name,
        name: b.total ? `7-day total, to ${when(b.e)} ${dateOf(b.e)}` : spanText(b.s, b.e),
        value: `${rangeText(b)} water`,
        source: "NWS WPC",
        total: b.total,
      });
    }
  }
  return rows;
}

// Periods that haven't ended yet (an old cached copy may start in the past).
function current(cached) {
  const now = Date.now();
  const periods = cached.periods
    .filter((p) => !p.endTime || new Date(p.endTime).getTime() > now)
    .slice(0, MAX_PERIODS)
    .map((p) => toPeriod(p, cached.grid, cached.totals));
  return { periods, totals: totalsOf(cached, now) };
}

function readCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY));
  } catch (e) {
    return null;
  }
}

function writeCache(value) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(value));
  } catch (e) {
    /* private mode or full storage: just skip caching */
  }
}

async function lookupUrls() {
  const res = await fetch(`https://api.weather.gov/points/${POINT.lat},${POINT.lng}`, { headers: HEADERS });
  if (!res.ok) throw new Error(`points ${res.status}`);
  const p = (await res.json()).properties;
  return { forecastUrl: p.forecast, gridUrl: p.forecastGridData };
}

async function fetchAll(urls) {
  const [forecastRes, gridRes] = await Promise.all([
    fetch(urls.forecastUrl, { headers: HEADERS }),
    fetch(urls.gridUrl, { headers: HEADERS }).catch(() => null),
  ]);
  return { forecastRes, gridRes };
}

// Extra detail: null if the map service can't be reached.
async function fetchTotals() {
  try {
    const res = await fetch(WPC_URL);
    return res.ok ? slimTotals(await res.json()) : null;
  } catch (e) {
    return null;
  }
}

let inflight = null;

/**
 * Calls onForecast({ periods, totals }) with the forecast: at once with a saved copy if there is one, then again
 * with fresh data when the saved copy is older than 30 minutes. Fails quietly.
 */
export async function loadForecast(onForecast) {
  const cached = readCache();
  if (cached && cached.periods) {
    const forecast = current(cached);
    if (forecast.periods.length) onForecast(forecast);
    if (Date.now() - cached.at < FRESH_MS && forecast.periods.length) return;
  }
  try {
    if (!inflight) {
      inflight = (async () => {
        const totalsPromise = fetchTotals();
        let urls = cached && cached.urls && cached.urls.gridUrl ? cached.urls : await lookupUrls();
        let { forecastRes, gridRes } = await fetchAll(urls);
        // The service occasionally moves a grid: look the point up again once.
        if (forecastRes.status === 404 && cached && cached.urls) {
          urls = await lookupUrls();
          ({ forecastRes, gridRes } = await fetchAll(urls));
        }
        if (!forecastRes.ok) throw new Error(`forecast ${forecastRes.status}`);
        const data = await forecastRes.json();
        const periods = (data.properties && data.properties.periods) || [];
        if (!periods.length) throw new Error("no periods");
        // The grid is extra detail: without it the panel just leaves out the amounts.
        let grid = null;
        try {
          if (gridRes && gridRes.ok) grid = slimGrid((await gridRes.json()).properties || {});
        } catch (e) {
          grid = null;
        }
        const fresh = { at: Date.now(), urls, periods, grid, totals: await totalsPromise };
        writeCache(fresh);
        return fresh;
      })().finally(() => {
        inflight = null;
      });
    }
    onForecast(current(await inflight));
  } catch (e) {
    // Leave whatever is showing (or nothing). The forecast is a nice extra, not a must.
  }
}
