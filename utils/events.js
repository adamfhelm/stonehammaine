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

export function upcomingEvents(events, { limit, categories } = {}) {
  const today = todayISO();
  let list = events
    .filter((e) => (e.endDate || e.date) >= today)
    .filter((e) => !categories || !categories.length || categories.includes(e.category))
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));
  if (limit) list = list.slice(0, limit);
  return list;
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
      address: { "@type": "PostalAddress", addressLocality: "Stoneham", addressRegion: "ME", addressCountry: "US" },
    },
  };
}
