/*
 * Event parsing for the events collector (scripts/events/collect.js).
 *
 * Everything here is pure: text in, events out, no network. Three machine-readable
 * formats are understood, so no AI is needed for sites that publish one of them:
 *
 *   - iCalendar feeds (.ics), the format calendar apps subscribe to
 *   - schema.org Event data embedded in a page (<script type="application/ld+json">),
 *     which many sites add for search engines
 *   - The Events Calendar's REST feed (/wp-json/tribe/events/v1/events), common on
 *     WordPress sites
 *
 * Each parser returns "raw" events ({ title, start, end, allDay, location, description,
 * url }), where start/end are { date: "YYYY-MM-DD", time: "HH:MM" | null } in Maine time.
 * toSiteEvent() turns one into the shape of content/events.json.
 */
const cheerio = require("cheerio");

const TIME_ZONE = "America/New_York";

// ---------- dates and times ----------

// Wall-clock date and time in Maine for an instant.
function nyParts(date) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

function todayISO(now = new Date()) {
  return nyParts(now).date;
}

function addDays(iso, days) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

// ISO 8601 from JSON-LD or a REST feed. Date only -> all-day; a time with no offset is
// taken as Maine wall-clock time; a time with an offset or Z is converted to Maine time.
function parseIsoDateTime(value) {
  if (!value || typeof value !== "string") return null;
  const s = value.trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: null };
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/);
  if (!m) return null;
  if (!m[6]) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: `${m[4]}:${m[5]}` };
  const t = new Date(s.replace(" ", "T"));
  return Number.isNaN(t.getTime()) ? null : nyParts(t);
}

// "19:00" -> "7:00 PM"
function clock(hhmm) {
  if (!hhmm) return "";
  let [h, m] = hhmm.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
}

// ---------- text ----------

function cleanText(value, max = 600) {
  if (value == null) return "";
  let s = String(value);
  if (/[<>]/.test(s)) s = cheerio.load(`<div>${s}</div>`)("div").text();
  // Any HTML character codes left over (&#038; &amp; &rsquo; &#x2019;).
  const NAMED = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…" };
  for (let i = 0; i < 2 && /&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(s); i++) {
    s = s.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, code) => {
      if (code[0] === "#") {
        const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return n > 0 && n < 0x110000 ? String.fromCodePoint(n === 160 ? 32 : n) : m;
      }
      return NAMED[code.toLowerCase()] !== undefined ? NAMED[code.toLowerCase()] : m;
    });
  }
  // Markup that arrived as character codes ("&lt;p&gt;…") is markup after decoding: strip it too.
  if (/<\/?[a-z][^>]*>/i.test(s)) s = cheerio.load(`<div>${s}</div>`)("div").text();
  s = s.replace(/\\n|\\r|\\t/g, " ").replace(/\s+/g, " ").trim();
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
}

function slug(s) {
  return String(s)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

// Titles compared loosely, for spotting the same event listed twice.
// Calendar entries that announce a closure or cancellation rather than an event.
function isNotice(title) {
  const t = String(title || "").trim();
  return /^(the )?(library |office |museum |store |gallery )?(is )?(closed|closing early|cancel+ed|postponed)([\s:,–—-]+(for|on|today|until|due)\b.*)?$/i.test(t) || /[-–—:(]\s*(closed|cancel+ed|postponed)\)?\s*$/i.test(t) || /\b(is|are) closed\b|\bclosed (today|tonight|for the)\b/i.test(t) || /\b(winter|summer|fall|spring|holiday|store|shop|business|operating|opening|new) hours\s*!?$/i.test(t) || /\b(departments?|offices?|town hall|library) (are |is )?closed\b/i.test(t) || /^(the )?(library|office|town office|museum) (is )?(closing|closes|opening late|opens late)\b/i.test(t) || /^(christmas( day| eve)?|new year'?s( day| eve)?|thanksgiving( day)?|independence day|memorial day|labor day|veterans'? day|columbus day|indigenous peoples'? day|patriots'? day|presidents'? day|martin luther king,? jr\.? day|juneteenth|good friday)$/i.test(t);
}

function titleKey(s) {
  return slug(s).replace(/-(the|a|an|and|at|of)-/g, "-");
}

// ---------- iCalendar ----------

function unfoldIcs(text) {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "");
}

function icsUnescape(v) {
  return v.replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
}

// DTSTART;TZID=America/New_York:20270116T190000 | DTSTART:20270117T000000Z | DTSTART;VALUE=DATE:20270116
function parseIcsDate(params, value) {
  const v = value.trim();
  let m = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: null };
  m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!m) return null;
  if (m[7] === "Z") return nyParts(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])));
  // A TZID or a floating time: the wall-clock time as written. Feeds for places in
  // Maine use Eastern time; anything else is flagged so a person can check it.
  const out = { date: `${m[1]}-${m[2]}-${m[3]}`, time: `${m[4]}:${m[5]}` };
  const tz = (params.match(/TZID=([^;:]+)/i) || [])[1];
  if (tz && !/New_York|Eastern|US\/East/i.test(tz)) out.zoneNote = `time zone ${tz} not converted`;
  return out;
}

function parseIcs(text) {
  const events = [];
  let cur = null;
  for (const line of unfoldIcs(text).split("\n")) {
    if (line === "BEGIN:VEVENT") cur = {};
    else if (line === "END:VEVENT") {
      if (cur && cur.start && cur.title) events.push(cur);
      cur = null;
    } else if (cur) {
      const i = line.indexOf(":");
      if (i < 0) continue;
      const [name, ...rest] = line.slice(0, i).split(";");
      const params = rest.join(";");
      const value = line.slice(i + 1);
      switch (name.toUpperCase()) {
        case "SUMMARY": cur.title = cleanText(icsUnescape(value), 140); break;
        case "DTSTART": cur.start = parseIcsDate(params, value); cur.allDay = /VALUE=DATE(?!-)/i.test(params) || /^\d{8}$/.test(value.trim()); break;
        case "DTEND": cur.end = parseIcsDate(params, value); break;
        case "LOCATION": cur.location = cleanText(icsUnescape(value), 160); break;
        case "DESCRIPTION": cur.description = cleanText(icsUnescape(value)); break;
        case "URL": cur.url = value.trim(); break;
        case "RRULE": cur.recurring = value.trim(); break;
        case "STATUS": if (/CANCELLED/i.test(value)) cur.cancelled = true; break;
        default:
      }
    }
  }
  return events
    .filter((e) => !e.cancelled)
    .map((e) => {
      // An all-day DTEND is exclusive: an event on the 16th ends "on" the 17th.
      if (e.allDay && e.end && !e.end.time) e.end = { date: addDays(e.end.date, -1), time: null };
      return e;
    });
}

// ---------- schema.org JSON-LD ----------

function isEventType(t) {
  const types = Array.isArray(t) ? t : [t];
  return types.some((x) => typeof x === "string" && /(^|:|\/)([A-Za-z]*Event)$/.test(x) && !/^Event(Attendance|Status)/.test(x));
}

function* walkJsonLd(node) {
  if (Array.isArray(node)) {
    for (const n of node) yield* walkJsonLd(n);
  } else if (node && typeof node === "object") {
    if (isEventType(node["@type"])) yield node;
    if (node["@graph"]) yield* walkJsonLd(node["@graph"]);
    for (const key of ["subEvent", "event", "events", "itemListElement", "item"]) {
      if (node[key]) yield* walkJsonLd(node[key]);
    }
  }
}

function placeText(loc) {
  if (!loc) return "";
  if (typeof loc === "string") return cleanText(loc, 160);
  if (Array.isArray(loc)) return placeText(loc[0]);
  const name = loc.name ? cleanText(loc.name, 100) : "";
  const a = loc.address;
  let addr = "";
  if (typeof a === "string") addr = cleanText(a, 120);
  else if (a && typeof a === "object") addr = [a.streetAddress, a.addressLocality, a.addressRegion].filter(Boolean).map((x) => cleanText(x, 60)).join(", ");
  if (name && addr && !addr.includes(name)) return `${name}, ${addr}`;
  return name || addr;
}

function parseJsonLdEvents(html, pageUrl) {
  const $ = cheerio.load(html);
  const out = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    let data;
    try {
      data = JSON.parse($(el).contents().text().trim());
    } catch (e) {
      return; // malformed JSON-LD is common; skip it
    }
    for (const ev of walkJsonLd(data)) {
      const start = parseIsoDateTime(ev.startDate);
      if (!start || !ev.name) continue;
      if (ev.eventStatus && /Cancelled/i.test(String(ev.eventStatus))) continue;
      out.push({
        title: cleanText(ev.name, 140),
        start,
        end: parseIsoDateTime(ev.endDate),
        allDay: !start.time,
        location: placeText(ev.location),
        description: cleanText(ev.description),
        url: absolute(typeof ev.url === "string" ? ev.url : "", pageUrl) || pageUrl,
      });
    }
  });
  return out;
}

// ---------- The Events Calendar (WordPress) REST feed ----------

function parseTribeEvents(json) {
  const list = (json && json.events) || [];
  return list.map((ev) => {
    const start = parseIsoDateTime(ev.start_date);
    const end = parseIsoDateTime(ev.end_date);
    const allDay = Boolean(ev.all_day);
    const venue = ev.venue && !Array.isArray(ev.venue) ? ev.venue : null;
    return {
      title: cleanText(ev.title, 140),
      start: start && allDay ? { date: start.date, time: null } : start,
      end: end && allDay ? { date: end.date, time: null } : end,
      allDay,
      location: venue ? [venue.venue, venue.address, venue.city].filter(Boolean).map((x) => cleanText(x, 80)).join(", ") : "",
      description: cleanText(ev.excerpt || ev.description),
      url: ev.url || "",
    };
  }).filter((e) => e.title && e.start);
}

// ---------- Squarespace events pages ----------
// A Squarespace events page answers "?format=json" with its upcoming events; start and
// end are milliseconds since 1970.

function isSquarespace(html) {
  return /squarespace\.com|<!-- This is Squarespace\. -->|Static\.SQUARESPACE_CONTEXT/i.test(html);
}

function parseSquarespaceEvents(json, pageUrl) {
  const list = (json && (json.upcoming || (json.collection && json.items))) || [];
  return list.map((ev) => {
    const start = typeof ev.startDate === "number" ? nyParts(new Date(ev.startDate)) : null;
    const end = typeof ev.endDate === "number" ? nyParts(new Date(ev.endDate)) : null;
    const loc = ev.location || {};
    return {
      title: cleanText(ev.title, 140),
      start,
      end,
      allDay: false,
      location: [loc.addressTitle, loc.addressLine1, loc.addressLine2].filter(Boolean).map((x) => cleanText(x, 80)).join(", "),
      description: cleanText(ev.excerpt || ev.body),
      url: absolute(ev.fullUrl || "", pageUrl) || pageUrl,
    };
  }).filter((e) => e.title && e.start);
}

// Squarespace events list pages mark each event up the same way:
//   <article class="eventlist-event"> … <a class="eventlist-title-link" href>Title</a>
//   <time class="event-date" datetime="2026-10-03"> … <time class="event-time-localized-start">5:00 PM</time>
//   <li class="eventlist-meta-address">Place <a href="http://maps.google.com?q=Address">(map)</a></li>
//   <a class="eventlist-meta-export-google" href="…&dates=20261003T210000Z/20261003T220000Z…">
// The Google Calendar link carries exact UTC times (or all-day dates, end exclusive), so it
// is used first; the visible date and times are the fallback. Past events are skipped.
function googleDates(href) {
  const m = /[?&]dates=([0-9TZ]+)\/([0-9TZ]+)/.exec(href || "");
  if (!m) return null;
  const one = (v) => {
    let x = v.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (x) return { date: `${x[1]}-${x[2]}-${x[3]}`, time: null };
    x = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
    if (x) return nyParts(new Date(Date.UTC(+x[1], +x[2] - 1, +x[3], +x[4], +x[5], +x[6])));
    x = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/);
    return x ? { date: `${x[1]}-${x[2]}-${x[3]}`, time: `${x[4]}:${x[5]}` } : null;
  };
  const start = one(m[1]);
  let end = one(m[2]);
  if (!start) return null;
  const allDay = !start.time;
  if (allDay && end) end = { date: addDays(end.date, -1), time: null };
  return { start, end, allDay };
}

// "5:00 PM" -> "17:00"
function to24(text) {
  const m = /(\d{1,2}):(\d{2})\s*([AP])\.?M/i.exec(text || "");
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (/p/i.test(m[3])) h += 12;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

function parseSquarespaceList(html, pageUrl) {
  const $ = cheerio.load(html);
  const out = [];
  $("article.eventlist-event").each((_, el) => {
    const ev = $(el);
    if (ev.hasClass("eventlist-event--past")) return;
    const link = ev.find("a.eventlist-title-link").first();
    const title = cleanText(link.text() || ev.find(".eventlist-title").first().text(), 140);
    if (!title) return;
    let when = googleDates(ev.find("a.eventlist-meta-export-google").attr("href"));
    if (!when) {
      const dates = ev.find("time.event-date").map((i, t) => $(t).attr("datetime")).get().filter(Boolean);
      const startDate = parseIsoDateTime(dates[0]);
      if (!startDate) return;
      const t1 = to24(ev.find("time.event-time-localized-start, time.event-time-12hr-start").first().text());
      const t2 = to24(ev.find("time.event-time-localized-end, time.event-time-12hr-end").first().text());
      const endDate = dates[1] ? parseIsoDateTime(dates[dates.length - 1]) : startDate;
      when = {
        start: { date: startDate.date, time: t1 },
        end: endDate ? { date: endDate.date, time: t2 } : null,
        allDay: !t1,
      };
    }
    const addr = ev.find("li.eventlist-meta-address").first();
    const mapQ = (/[?&]q=([^&]+)/.exec(addr.find("a").attr("href") || "") || [])[1];
    const placeName = cleanText(addr.clone().find("a").remove().end().text(), 100);
    let address = mapQ ? cleanText(decodeURIComponent(mapQ.replace(/\+/g, " ")), 140).replace(/,?\s*United States$/i, "").replace(/,?\s*\d{5}(-\d{4})?$/, "") : "";
    if (address && placeName && address.toLowerCase().includes(placeName.toLowerCase())) address = "";
    const desc = ev.find(".eventlist-description, .eventlist-excerpt").first().clone();
    desc.find("script, style").remove();
    out.push({
      title,
      start: when.start,
      end: when.end,
      allDay: when.allDay,
      location: [placeName, address].filter(Boolean).join(", "),
      description: cleanText(desc.text()),
      url: absolute(link.attr("href"), pageUrl) || pageUrl,
    });
  });
  return out;
}

// ChamberMate chamber-of-commerce sites (bethelmaine.com) draw everything with JavaScript
// from api.chambermate.com; the page's own calendar asks getEventsInfo for the list.
// Times come back in UTC without a "Z"; noTimes marks an all-day entry.
function isChambermate(html) {
  return /RSSM-Prerender/.test(html) && /envConfig\.js/.test(html);
}

function parseChambermateEvents(json) {
  const list = (json && json.data && json.data.events) || [];
  const out = [];
  for (const e of list) {
    const title = cleanText(e.eventName, 140);
    if (!title || !e.startDateTime) continue;
    const utc = (v) => (v ? new Date(/[zZ]|[+-]\d\d:\d\d$/.test(v) ? v : v + "Z") : null);
    const s = utc(e.startDateTime);
    const f = utc(e.endDateTime);
    if (!s || isNaN(s)) continue;
    let start = nyParts(s);
    const end = f && !isNaN(f) ? nyParts(f) : null;
    // "12:00 PM to 12:00 PM" across several days is how an entry without real times
    // comes back; treat it as all day rather than show a made-up noon start.
    const allDay = !!e.noTimes || !!(end && end.date !== start.date && end.time === start.time);
    if (allDay) start.time = null;
    if (end && (allDay || e.noEndTime)) end.time = null;
    const a = e.address || {};
    const place = [a.name, a.street1, a.city].filter(Boolean).map((x) => cleanText(x, 80));
    const hosts = (e.associations || []).map((x) => x.company && x.company.companyName).filter(Boolean);
    out.push({
      title,
      start,
      end: end && (end.date !== start.date || end.time) ? end : null,
      allDay,
      location: [...new Set(place)].join(", "),
      description: cleanText(e.eventDescription || e.seoDescription || ""),
      url: e.eventDetailUrl || e.eventUrl || null,
      host: hosts.length ? cleanText(hosts[0], 100) : "",
      cost: cleanText(e.admission || "", 100),
      signUp: e.registrationUrl || "",
    });
  }
  return out;
}

// ---------- finding feeds and event pages on a page ----------

function absolute(href, base) {
  if (!href) return "";
  try {
    const u = new URL(href.replace(/^webcal:/i, "https:"), base);
    return /^https?:$/.test(u.protocol) ? u.href.replace(/#.*$/, "") : "";
  } catch (e) {
    return "";
  }
}

const EVENT_WORDS = /\b(events?|calendar|happenings|what'?s[ -]on|upcoming|concerts?|live music|classes|workshops)\b/i;

// Calendar feeds the page links to, whether The Events Calendar is installed, and
// links on the same site that look like an events page.
function discover(html, pageUrl) {
  const $ = cheerio.load(html);
  const host = new URL(pageUrl).host;
  const feeds = new Set();
  const eventPages = new Set();
  $('link[type="text/calendar"], link[rel="alternate"][href*=".ics"]').each((_, el) => {
    const u = absolute($(el).attr("href"), pageUrl);
    if (u) feeds.add(u);
  });
  $("a[href]").each((_, el) => {
    const raw = $(el).attr("href") || "";
    const u = absolute(raw, pageUrl);
    if (!u) return;
    if (/^webcal:/i.test(raw) || /\.ics(\?|$)/i.test(u) || /[?&](ical|outlook-ical)=1/i.test(u)) {
      feeds.add(u);
      return;
    }
    const text = $(el).text().trim();
    const path = new URL(u).pathname;
    if (new URL(u).host === host && u !== pageUrl && (EVENT_WORDS.test(text) || EVENT_WORDS.test(path.replace(/[-_/]/g, " ")))) {
      eventPages.add(u);
    }
  });
  // CivicPlus town websites (fryeburgmaine.org): Calendar.aspx?CID=14 has an iCalendar
  // feed for each calendar at /common/modules/iCalendar/iCalendar.aspx?catID=14&feed=calendar.
  if (/civicplus|\/common\/modules\/iCalendar\//i.test(html) || /calendar\.aspx\?cid=/i.test(html)) {
    const cids = new Set();
    for (const m of html.matchAll(/calendar\.aspx\?(?:[^"'\s]*&(?:amp;)?)?CID=(\d+)/gi)) cids.add(m[1]);
    const origin = new URL(pageUrl).origin;
    for (const cid of [...cids].slice(0, 5)) feeds.add(`${origin}/common/modules/iCalendar/iCalendar.aspx?catID=${cid}&feed=calendar`);
    for (const u of [...eventPages]) if (/calendar\.aspx/i.test(u)) eventPages.delete(u); // the feed replaces these
  }
  const tribe = /tribe-events|wp-json\/tribe\/events|the-events-calendar/i.test(html);
  return { feeds: [...feeds], eventPages: [...eventPages], tribe };
}

// ---------- the site's event shape ----------

const WINTER_WORDS = /\b(ski|skiing|snowshoe|snowmobil|ice fishing|ice-fishing|winter|sled|skating|snow)\b/i;

// "First Day Hike — Greater Lovell Land Trust" -> "First Day Hike": page titles often end
// with the site's name.
function trimSiteName(title, name) {
  if (!name) return title;
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const trimmed = title.replace(new RegExp(`\\s*[—–|:-]\\s*${esc}\\s*$`, "i"), "").trim();
  return trimmed || title;
}

// A mailing address (PO Box) says nothing about where an event happens.
function eventPlace(location, name) {
  if (!location || /\b(P\.?\s?O\.?\s?Box|Post Office Box)\b/i.test(location)) return "";
  return location;
}

// "Have fun! Don't forget to register!": a description that doesn't say what the event is.
function thinDescription(text) {
  const t = String(text || "").trim();
  if (t.length < 60) return true;
  return /^(please )?see (the )?(picture|image|flyer|poster|photo)/i.test(t);
}

function toSiteEvent(raw, source) {
  raw = { ...raw, title: trimSiteName(raw.title, source.name), location: eventPlace(raw.location, source.name) };
  const date = raw.start.date;
  const endDate = raw.end && raw.end.date > date ? raw.end.date : undefined;
  let time = "";
  if (!raw.allDay && raw.start.time) {
    time = clock(raw.start.time);
    if (raw.end && raw.end.time && raw.end.date === date && raw.end.time !== raw.start.time) time += ` – ${clock(raw.end.time)}`;
  }
  const notes = [];
  if (raw.recurring) notes.push(`repeats (${raw.recurring}); only the first date is listed`);
  if (raw.start.zoneNote) notes.push(raw.start.zoneNote);
  if (!raw.location) notes.push("no meeting place given: check the event page");
  if (thinDescription(raw.description)) notes.push("the source says little about what this is: check the event page");
  const event = {
    id: `${slug(raw.title)}-${date}`,
    placeholder: true, // unconfirmed until a person checks it (content/README.md)
    title: raw.title,
    date,
  };
  if (endDate) event.endDate = endDate;
  Object.assign(event, {
    time,
    location: raw.location || "",
    summary: source.name || "",
    category: WINTER_WORDS.test(`${raw.title} ${raw.description}`) ? "winter" : "community",
    description: raw.description || "",
    town: townOf(raw.location, source.town),
    interests: interestsOf(raw.title, raw.description),
    ...(raw.host ? { host: raw.host } : {}),
    ...(raw.cost ? { cost: raw.cost } : {}),
    ...(raw.signUp ? { signUp: raw.signUp } : {}),
    source: {
      name: source.name || "",
      business: source.business || undefined,
      url: raw.url || source.url,
      foundOn: source.foundOn || source.url,
      method: source.method,
    },
  });
  if (notes.length) event.source.notes = notes;
  return event;
}

// ---------- repeating events ----------
// Calendars list a weekly program as one entry per date: Story Time 26 times. Entries from
// the same source with the same title, seen MIN_SERIES or more times, become one series
// entry with a schedule ("Every Wednesday") and its list of dates. Series entries can be
// collapsed again with new dates added (step 3 does this), so the function is repeatable.
const MIN_SERIES = 3;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ORDINAL = ["First", "Second", "Third", "Fourth", "Fifth"];
const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function weekdayOf(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function daysBetween(a, b) {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
}

function shortDay(iso) {
  const [, m, d] = iso.split("-").map(Number);
  return `${MONTH_ABBR[m - 1]} ${d}`;
}

function joinWords(list) {
  return list.length < 3 ? list.join(" and ") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

function mostCommon(values) {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  let best = null;
  let n = 0;
  for (const [v, c] of counts) if (c > n) [best, n] = [v, c];
  return { value: best, share: values.length ? n / values.length : 0 };
}

// "Every Wednesday", "Every other Tuesday", "Second Monday of the month",
// "Tuesdays and Thursdays", "Weekdays", "Daily".
function describeSchedule(dates) {
  const days = [...new Set(dates.map(weekdayOf))].sort((a, b) => a - b);
  const gaps = dates.slice(1).map((d, i) => daysBetween(dates[i], d)).sort((a, b) => a - b);
  const gap = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0;
  if (days.length === 1) {
    const day = WEEKDAYS[days[0]];
    if (gap === 7) return `Every ${day}`;
    if (gap === 14) return `Every other ${day}`;
    if (gap >= 21 && gap <= 42) {
      const nth = [...new Set(dates.map((d) => Math.ceil(Number(d.slice(8)) / 7)))];
      return nth.length === 1 ? `${ORDINAL[nth[0] - 1]} ${day} of the month` : `A ${day} each month`;
    }
    return `Some ${day}s`;
  }
  // "Daily" and "Weekdays" only when nearly every such day in the span has a date.
  const span = daysBetween(dates[0], dates[dates.length - 1]) + 1;
  const possible = (want) => {
    let n = 0;
    for (let i = 0; i < span; i++) if (want.includes(weekdayOf(addDays(dates[0], i)))) n++;
    return n;
  };
  if (days.length === 7) return dates.length >= 0.8 * span ? "Daily" : "Several days a week";
  if (days.join() === "1,2,3,4,5" && dates.length >= 0.8 * possible([1, 2, 3, 4, 5])) return "Weekdays";
  if (days.length >= 4) return "Several days a week";
  return joinWords(days.map((d) => `${WEEKDAYS[d]}s`));
}

function collapseSeries(events, min = MIN_SERIES) {
  // Open up earlier series so new dates join them.
  const flat = events.flatMap((e) =>
    e.recurring ? e.recurring.occurrences.map((o) => ({ ...e, recurring: undefined, date: o.date, endDate: o.endDate, time: o.time, url: o.url })) : [e]
  );
  const groups = new Map();
  for (const e of flat) {
    const key = `${(e.source && e.source.name) || ""}|${titleKey(e.title)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e);
  }
  const out = [];
  for (const list of groups.values()) {
    const byDate = new Map();
    for (const e of list) if (!byDate.has(e.date)) byDate.set(e.date, e);
    const items = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
    if (items.length < min) {
      out.push(...items.map((e) => { const { recurring, ...rest } = e; return rest; }));
      continue;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const dates = items.map((e) => e.date);
    const time = mostCommon(items.map((e) => e.time || ""));
    const place = mostCommon(items.map((e) => e.location || ""));
    // Entries that overlap (each one runs past the next one's start) aren't real
    // occurrences, so their weekdays mean nothing.
    const overlapping = items.some((e, i) => i > 0 && items[i - 1].endDate && items[i - 1].endDate >= e.date);
    const schedule = overlapping ? "Dates unclear" : describeSchedule(dates);
    const { recurring, endDate, ...base } = first;
    const series = {
      ...base,
      id: `${slug(first.title)}-series`,
      date: first.date,
      endDate: last.endDate && last.endDate > last.date ? last.endDate : last.date,
      time: overlapping ? "" : time.share >= 0.6 ? time.value : "Times vary",
      location: place.value,
      description: (items.find((e) => e.description) || first).description || "",
      recurring: {
        ...(overlapping ? { unclear: true } : {}),
        schedule,
        text: `${schedule}, ${shortDay(first.date)} – ${shortDay(last.date)}`,
        count: items.length,
        occurrences: items.map((e) => ({ date: e.date, endDate: e.endDate, time: e.time, url: e.url })),
      },
    };
    if (items.some((e) => e.status === "already listed")) series.status = "already listed";
    out.push(series);
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

// ---------- town and general interest ----------
// The towns the site covers (within about 30 minutes of Stoneham), then the other towns
// these sources list. A village maps to its town.
const AREA_TOWNS = ["Bethel", "Norway", "Bridgton", "Stoneham", "Lovell", "Waterford", "Fryeburg"];
const OTHER_TOWNS = ["Newry", "Greenwood", "Albany", "Gilead", "Hanover", "Andover", "Rumford", "Woodstock", "West Paris", "Paris", "Oxford", "Harrison", "Naples", "Sweden", "Stow", "Denmark", "Brownfield", "Casco", "Sebago", "Raymond", "Otisfield", "Mexico", "Shelburne", "Chatham", "Conway", "North Conway"];
const VILLAGES = { "center lovell": "Lovell", "north lovell": "Lovell", "south paris": "Paris", "bryant pond": "Woodstock", "locke mills": "Greenwood", "east waterford": "Waterford", "south waterford": "Waterford", "north waterford": "Waterford", "north bridgton": "Bridgton", "west bethel": "Bethel", "east stoneham": "Stoneham", "north fryeburg": "Fryeburg", "east fryeburg": "Fryeburg" };

function townOf(location, fallback) {
  const text = String(location || "").toLowerCase();
  let best = null;
  let at = -1;
  const consider = (name, town) => {
    const re = new RegExp(`\\b${name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g");
    for (const m of text.matchAll(re)) if (m.index >= at) [best, at] = [town, m.index]; // the last town named wins ("Main St, Bethel")
  };
  for (const t of [...AREA_TOWNS, ...OTHER_TOWNS]) consider(t, t);
  for (const [v, t] of Object.entries(VILLAGES)) consider(v, t);
  return best || fallback || "";
}

// General interests, by words in the title and description. An event can have several.
const INTERESTS = [
  ["Music & nightlife", /\b(live music|music|concert|band|karaoke|trivia|open mic|dj|hoot night|jazz|bluegrass|folk|singer|songwriter|duo|trio|orchestra|choir|chorus|sing-?along|live at|live!|bar\b|pub\b|club bethel)/i],
  ["Arts & culture", /\b(art|arts|artist|exhibit|exhibition|gallery|museum|theat(er|re)|film|movie|cinema|opera|poetry|poem|author|book|reading|writer|writing|history|historical|lecture|talk|webinar|story swap|play\b|painting|photography|quilt)/i],
  ["Family & kids", /\b(story ?time|storytime|kids?|children|child|family|families|toddlers?|tyke|teens?|youth|homeschool|puddle ducks|playgroup|lego|bab(y|ies)|preschool|ages? \d|grades?|easter egg|santa|camp\b)/i],
  ["Outdoors & nature", /\b(hike|hiking|walk|trail|snowshoe|ski|skiing|xc|nordic|nature|bird|birding|wildlife|maple|sugaring|lake|pond|paddl|kayak|canoe|fish|fishing|derby|sled|skat(e|ing)|outdoor|forest|trees?\b|corvids?|woodpeckers?|ravens?|stars|snow sculpture|mountain|river|garden|land trust)/i],
  ["Food & drink", /\b(supper|dinner|lunch|potluck|pizza|breakfast|brunch|beer|wine|brew|brewfest|mixology|cocktail|tasting|bake|baking|bean|chili|cook|cooking|farmers'? market|food|caf[eé])/i],
  ["Fitness & wellness", /\b(yoga|qigong|tai chi|gym|fitness|personal training|walking program|line danc|dance class|zumba|pilates|meditation|wellness|exercise|recovery|aerobics|stretch)/i],
  ["Classes & workshops", /\b(class|classes|workshop|craft|crafts|knit|knitting|crochet|sew|sewing|tech help|ornament|clinic|lesson|making|mahjong|chess|bridge club|board games|game night|learn)/i],
  ["Holidays & festivals", /\b(festival|fair|carnival|christmas|holiday|new year|easter|halloween|thanksgiving|valentine|st\.? patrick|celebration|tree lighting|fireworks|pond-a-palooza|parade|winter carnival|turns \d+)/i],
  ["Town & meetings", /\b(meeting|board|committee|select ?board|selectmen|hearing|town office|budget|planning|ordinance|election|vote|warrant)\b/i],
];
const DEFAULT_INTEREST = "Community";

function interestsOf(title, description = "") {
  const t = String(title || "");
  const all = `${t} ${description || ""}`;
  // The title decides first; the description only when the title says nothing.
  let found = INTERESTS.filter(([, re]) => re.test(t)).map(([name]) => name);
  if (!found.length) found = INTERESTS.filter(([, re]) => re.test(all)).map(([name]) => name);
  // A meeting is a meeting, whatever its board is about.
  if (found.includes("Town & meetings") && /\b(board|committee|select ?board|hearing)\b/i.test(t)) found = ["Town & meetings"];
  return found.length ? found.slice(0, 3) : [DEFAULT_INTEREST];
}

module.exports = {
  TIME_ZONE,
  todayISO,
  addDays,
  parseIsoDateTime,
  parseIcs,
  parseJsonLdEvents,
  parseTribeEvents,
  isSquarespace,
  parseSquarespaceEvents,
  parseSquarespaceList,
  isChambermate,
  parseChambermateEvents,
  discover,
  toSiteEvent,
  titleKey,
  isNotice,
  describeSchedule,
  collapseSeries,
  AREA_TOWNS,
  townOf,
  INTERESTS,
  interestsOf,
  thinDescription,
  cleanText,
};
