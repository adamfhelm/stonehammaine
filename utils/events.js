// Event helpers. Dates in content/events.json are plain YYYY-MM-DD strings
// interpreted in the town's time zone, so an event stays "upcoming" for the
// whole of its day in Maine regardless of where the visitor is.
const TIME_ZONE = "America/New_York";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parts(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

export function todayISO(now = new Date()) {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

// A repeating event is one entry with its schedule ("Every Wednesday") and its dates.
// It is shown once, under its next date; `startDate` keeps the first one.
function atNextDate(e, today) {
  if (!Array.isArray(e.dates) || !e.dates.length) return e;
  const next = e.dates.find((d) => d >= today);
  return next ? { ...e, date: next, startDate: e.date } : null;
}

// `oneOffFirst` (for short lists like the home page's) fills the list with one-time events
// before repeating ones, so a weekly story time doesn't crowd out the special events.
export function upcomingEvents(events, { limit, categories, oneOffFirst } = {}) {
  const today = todayISO();
  let list = events
    .filter((e) => (e.endDate || e.date) >= today)
    .filter((e) => !categories || !categories.length || categories.includes(e.category))
    .map((e) => atNextDate(e, today))
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (oneOffFirst && limit) {
    const once = list.filter((e) => !e.schedule);
    list = once.length >= limit ? once : [...once, ...list.filter((e) => e.schedule)].sort((a, b) => a.date.localeCompare(b.date));
  }
  if (limit) list = list.slice(0, limit);
  return list;
}

// How far an event is from Stoneham: the straight line to the town line, worked out by the
// events collector (scripts/events/places.js). "" when unknown.
export function distanceText(e) {
  if (!e || typeof e.distanceMi !== "number") return "";
  if (e.distanceMi < 0.5) return "In Stoneham";
  return `${Math.max(1, Math.round(e.distanceMi))} mi from Stoneham`;
}

// The towns the site covers (within about 30 minutes of Stoneham), and the general
// interests the events collector tags events with (scripts/events/lib.js keeps the same lists).
export const AREA_TOWNS = ["Stoneham", "Bethel", "Lovell", "Waterford", "Norway", "Bridgton", "Fryeburg"];
export const INTEREST_NAMES = [
  "Music & nightlife",
  "Arts & culture",
  "Family & kids",
  "Outdoors & nature",
  "Food & drink",
  "Fitness & wellness",
  "Classes & workshops",
  "Holidays & festivals",
  "Community",
  "Town & meetings",
];

// Events written by hand have no tags: they're in Stoneham, and winter ones are outdoors.
export function interestsOf(event) {
  if (event.interests && event.interests.length) return event.interests;
  return [event.category === "winter" ? "Outdoors & nature" : "Community"];
}

export function townOf(event) {
  return event.town || "Stoneham";
}

// Minutes after midnight for "6:30 PM – 8:00 PM", for ordering a day's events; untimed last.
export function startMinutes(time) {
  const m = /(\d{1,2}):(\d{2})\s*([AP])M/i.exec(time || "");
  if (!m) return 24 * 60;
  return (Number(m[1]) % 12) * 60 + Number(m[2]) + (/p/i.test(m[3]) ? 720 : 0);
}

// Every date an event happens on from `from` on: each date of a series, each day of a
// multi-day event (up to a month), or its one date.
export function occurrenceDates(event, from) {
  if (Array.isArray(event.dates) && event.dates.length) return event.dates.filter((d) => d >= from);
  const out = [];
  const [y, m, d] = event.date.split("-").map(Number);
  const end = event.endDate || event.date;
  for (let i = 0; i < 31; i++) {
    const day = new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10);
    if (day > end) break;
    if (day >= from) out.push(day);
  }
  return out;
}

// "Every Wednesday, through Jun 16"
export function scheduleText(event) {
  if (!event.schedule) return "";
  const p = parts(event.endDate || event.date);
  return `${event.schedule}, through ${MONTHS[p.m - 1]} ${p.d}`;
}

export function monthAbbr(iso) {
  return MONTHS[parts(iso).m - 1];
}

export function dayOfMonth(iso) {
  return parts(iso).d;
}

// "Sat, Dec 19"
export function shortDate(iso) {
  const p = parts(iso);
  return `${DAYS[p.weekday]}, ${MONTHS[p.m - 1]} ${p.d}`;
}

// "Saturday, December 19, 2026"
export function longDate(iso) {
  const p = parts(iso);
  return new Date(Date.UTC(p.y, p.m - 1, p.d)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function placeTown(location) {
  const last = String(location || "").split(",").pop().replace(/\b(ME|Maine)\b.*$/, "").trim();
  return last && !/\d/.test(last) ? last : "Stoneham";
}

export function eventJsonLd(event, siteUrl) {
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    startDate: event.date,
    endDate: event.endDate || event.date,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    description: event.description,
    url: `${siteUrl}/explore/events#${event.id}`,
    location: {
      "@type": "Place",
      name: event.location,
      // The town is the last part of the location ("Gould Fieldhouse, Church Street, Bethel").
      address: { "@type": "PostalAddress", addressLocality: event.town || placeTown(event.location), addressRegion: "ME", addressCountry: "US" },
    },
  };
}
