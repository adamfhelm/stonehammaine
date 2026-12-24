#!/usr/bin/env node
/*
 * Events collector, step 1: find upcoming events that local sites already publish in a
 * machine-readable form. No AI and no Facebook: only the sources in
 * content/event-sources.json, read politely.
 *
 *   npm run events:collect                 every source
 *   npm run events:collect -- --source harvest-gold-gallery
 *   npm run events:collect -- --days 120   look this far ahead (default 180)
 *
 * For each source page it looks for, in order:
 *   1. a calendar feed (.ics) linked from the page, or the page itself being one
 *   2. schema.org Event data embedded in the page
 *   3. a Squarespace events list (the marked-up list on the page itself), a ChamberMate
 *      chamber site's events calendar (the same request its own calendar page makes), or the
 *      events feed of WordPress sites using The Events Calendar
 *   4. links to the site's own events page, which get the same three checks
 * Pages with none of these are listed as "needs reading": step 3 (AI) will read those.
 *
 * Nothing on the site changes. Results go to .cache/events/candidates.json: events in
 * the shape of content/events.json, each marked "placeholder": true with its source, and
 * flagged "new" or "already listed". A later step proposes the new ones for review.
 *
 * Manners: identifies itself, obeys robots.txt, one request at a time with a pause
 * between requests to the same site, 15-second timeout, 3 MB cap per response.
 */
const fs = require("fs");
const path = require("path");
const lib = require("./lib");
const places = require("./places");

const ROOT = path.join(__dirname, "..", "..");
const SOURCES_FILE = path.join(ROOT, "content", "event-sources.json");
const EVENTS_FILE = path.join(ROOT, "content", "events.json");
const OUT_DIR = path.join(ROOT, ".cache", "events");
const OUT_FILE = path.join(OUT_DIR, "candidates.json");

const USER_AGENT = "StonehamMaineEvents/1.0 (+https://stonehammaine.com; event listings for the town visitor guide)";
const TIMEOUT_MS = 15000;
const MAX_BYTES = 3 * 1024 * 1024;
const PAUSE_MS = 1500; // between requests to the same host
const MAX_EVENT_PAGES = 3; // events pages followed from each source page

// ---------- arguments ----------

function args() {
  const a = process.argv.slice(2);
  const opt = { source: null, days: DAYS_AHEAD };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === "--source") opt.source = a[++i];
    else if (a[i] === "--days") opt.days = Number(a[++i]) || opt.days;
    else if (a[i] === "--help" || a[i] === "-h") {
      console.log(fs.readFileSync(__filename, "utf8").split("*/")[0]);
      process.exit(0);
    }
  }
  return opt;
}

// ---------- polite fetching ----------

const lastHit = new Map(); // host -> time of last request
const robotsCache = new Map(); // origin -> [disallowed path prefixes]

let DAYS_AHEAD = 180; // --days changes it; feeds that take an end date get this window

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function rawFetch(url, accept, postJson) {
  const host = new URL(url).host;
  const wait = (lastHit.get(host) || 0) + PAUSE_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
  const res = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: accept || "text/html,application/xhtml+xml,text/calendar,application/json;q=0.9,*/*;q=0.5",
      ...(postJson ? { "Content-Type": "application/json" } : {}),
    },
    ...(postJson ? { method: "POST", body: JSON.stringify(postJson) } : {}),
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const reader = res.body && res.body.getReader();
  const chunks = [];
  let size = 0;
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new Error("response larger than 3 MB");
      }
      chunks.push(value);
    }
  }
  return {
    ok: res.ok,
    status: res.status,
    url: res.url || url,
    type: (res.headers.get("content-type") || "").toLowerCase(),
    text: Buffer.concat(chunks).toString("utf8"),
  };
}

// robots.txt: the group for us by name, else the "*" group; missing or unreadable =
// everything allowed. Rules support * and $ and the longest match wins (Allow beats
// Disallow on a tie), as Google and RFC 9309 read them.
async function allowedByRobots(url) {
  const u = new URL(url);
  if (!robotsCache.has(u.origin)) {
    let rules = [];
    try {
      const r = await rawFetch(`${u.origin}/robots.txt`, "text/plain");
      if (r.ok && !/<html/i.test(r.text.slice(0, 500))) rules = parseRobots(r.text);
    } catch (e) {
      // no robots.txt reachable: nothing is disallowed
    }
    robotsCache.set(u.origin, rules);
  }
  return robotsAllows(robotsCache.get(u.origin), u.pathname + u.search);
}

function parseRobots(text) {
  const groups = []; // { agents: [], rules: [] }
  let cur = null;
  let lastWasAgent = false;
  for (const line of text.split(/\r?\n/)) {
    const m = line.replace(/#.*/, "").trim().match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === "user-agent") {
      if (!lastWasAgent) groups.push((cur = { agents: [], rules: [] }));
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (cur && (key === "allow" || key === "disallow") && val) cur.rules.push({ allow: key === "allow", path: val });
  }
  const mine = groups.filter((g) => g.agents.some((a) => a !== "*" && "stonehammaineevents".includes(a)));
  const chosen = mine.length ? mine : groups.filter((g) => g.agents.includes("*"));
  return chosen.flatMap((g) => g.rules);
}

function robotsPattern(path) {
  const anchored = path.endsWith("$");
  const body = (anchored ? path.slice(0, -1) : path).split("*").map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*");
  return new RegExp("^" + body + (anchored ? "$" : ""));
}

function robotsAllows(rules, pathAndQuery) {
  let best = null;
  for (const r of rules) {
    if (!robotsPattern(r.path).test(pathAndQuery)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return !best || best.allow;
}

async function get(url, accept, postJson) {
  if (!(await allowedByRobots(url))) return { skipped: "robots.txt asks robots not to read this page" };
  try {
    const r = await rawFetch(url, accept, postJson);
    if (!r.ok) return { error: `HTTP ${r.status}` };
    return r;
  } catch (e) {
    return { error: e.name === "TimeoutError" ? "timed out" : e.message };
  }
}

// ---------- one source ----------

async function readPage(url, source, report, seen) {
  const none = { found: [], eventPages: [], read: false };
  if (seen.has(url)) return none;
  seen.add(url);
  const page = await get(url);
  if (page.skipped || page.error) {
    report.problems.push(`${url}: ${page.skipped || page.error}`);
    return none;
  }
  const found = [];
  const ctx = (method, foundOn) => ({ ...source, method, foundOn: foundOn || page.url });

  // The page is itself a calendar feed.
  if (page.type.includes("text/calendar") || /^BEGIN:VCALENDAR/m.test(page.text.slice(0, 200))) {
    for (const e of lib.parseIcs(page.text)) found.push([e, ctx("calendar feed")]);
    report.methods.add("calendar feed");
    return { found, eventPages: [], read: true };
  }

  let structured = false; // the page lists events in a form read without AI
  const jsonLd = lib.parseJsonLdEvents(page.text, page.url);
  for (const e of jsonLd) found.push([e, ctx("event data on page")]);
  if (jsonLd.length) report.methods.add("event data on page");

  const d = lib.discover(page.text, page.url);
  for (const feed of d.feeds.slice(0, 3)) {
    if (seen.has(feed)) continue;
    seen.add(feed);
    const f = await get(feed, "text/calendar,*/*;q=0.5");
    if (f.skipped || f.error) {
      report.problems.push(`${feed}: ${f.skipped || f.error}`);
      continue;
    }
    if (/^BEGIN:VCALENDAR/m.test(f.text.slice(0, 500))) {
      for (const e of lib.parseIcs(f.text)) found.push([e, ctx("calendar feed", page.url)]);
      report.methods.add("calendar feed");
    }
  }

  if (d.tribe) {
    const origin = new URL(page.url).origin;
    // The feed comes in pages of 50; follow them through the window (at most 12 pages).
    let api = `${origin}/wp-json/tribe/events/v1/events?per_page=50&start_date=${lib.todayISO()}&end_date=${lib.addDays(lib.todayISO(), DAYS_AHEAD)}`;
    for (let pageNo = 0; api && pageNo < 12 && !seen.has(api); pageNo++) {
      seen.add(api);
      const t = await get(api, "application/json");
      if (t.skipped || t.error) break;
      let body;
      try {
        body = JSON.parse(t.text);
      } catch (e) {
        report.problems.push(`${api}: not readable as JSON`);
        break;
      }
      for (const e of lib.parseTribeEvents(body)) found.push([e, ctx("events calendar feed", page.url)]);
      report.methods.add("events calendar feed");
      api = body.next_rest_url && new URL(body.next_rest_url).origin === origin ? body.next_rest_url : null;
    }
  }

  if (lib.isChambermate(page.text)) {
    // The same request the site's own events calendar makes, for every upcoming event.
    const api = "https://api.chambermate.com/core/biz/webPresence/getEventsInfo";
    const domain = new URL(page.url).host;
    if (!seen.has(api + domain)) {
      seen.add(api + domain);
      const body = { websiteDomain: domain, isPortal: false, eventCategoriesSystemFieldOptionKeys: [], eventTypeCodes: ["CHMBR", "MBR", "COMM"], includeCategories: false, includePastEvents: false, rowCount: 800 };
      const j = await get(api, "application/json", body);
      if (j.skipped || j.error) report.problems.push(`${api}: ${j.skipped || j.error}`);
      else {
        try {
          const evs = lib.parseChambermateEvents(JSON.parse(j.text));
          for (const e of evs) found.push([e, ctx("chamber events calendar", page.url)]);
          report.methods.add("chamber events calendar");
          structured = true;
        } catch (e) {
          report.problems.push(`${api}: not readable as JSON`);
        }
      }
    }
  }

  if (lib.isSquarespace(page.text)) {
    const listed = lib.parseSquarespaceList(page.text, page.url);
    if (/class="eventlist-event[ "]/.test(page.text)) structured = true; // a list, even if all past
    for (const e of listed) found.push([e, ctx("events list on page")]);
    if (listed.length) report.methods.add("events list on page");
  }

  if (lib.isSquarespace(page.text) && !found.length) {
    const u = new URL(page.url);
    u.searchParams.set("format", "json");
    const api = u.href;
    if (!seen.has(api)) {
      seen.add(api);
      const j = await get(api, "application/json");
      if (!j.skipped && !j.error) {
        try {
          const evs = lib.parseSquarespaceEvents(JSON.parse(j.text), page.url);
          for (const e of evs) found.push([e, ctx("events page feed", page.url)]);
          if (evs.length) report.methods.add("events page feed");
        } catch (e) {
          // not an events page: Squarespace answers with something else
        }
      }
    }
  }

  return { found, eventPages: d.eventPages, read: true, structured: structured || found.length > 0 };
}

async function collectSource(source) {
  const report = { id: source.id, name: source.name, url: source.url, methods: new Set(), problems: [], found: 0, needsReading: [] };
  const seen = new Set();
  const all = [];
  const first = await readPage(source.url, source, report, seen);
  all.push(...first.found);
  // Follow a few of the site's own events pages.
  const pages = first.eventPages.slice(0, MAX_EVENT_PAGES);
  for (const p of pages) {
    const r = await readPage(p, source, report, seen);
    all.push(...r.found);
    if (r.read && !r.structured) report.needsReading.push(p);
    if (r.structured) report.structuredPages = (report.structuredPages || 0) + 1;
  }
  // Read, but nothing machine-readable anywhere: the start page goes to step 3.
  if (first.read && !first.structured && !report.structuredPages && !report.needsReading.length) report.needsReading.push(source.url);
  report.found = all.length;
  return { report, events: all };
}

// ---------- main ----------

async function main() {
  const opt = args();
  const config = JSON.parse(fs.readFileSync(SOURCES_FILE, "utf8"));
  let sources = config.sources.filter((s) => s.active !== false);
  if (opt.source) sources = sources.filter((s) => s.id === opt.source);
  if (!sources.length) {
    console.error(opt.source ? `No source with id "${opt.source}" in content/event-sources.json` : "No sources to read.");
    process.exit(1);
  }

  const today = lib.todayISO();
  DAYS_AHEAD = opt.days;
  const until = lib.addDays(today, opt.days);
  const listed = JSON.parse(fs.readFileSync(EVENTS_FILE, "utf8"));
  const listedKeys = new Set(listed.map((e) => `${e.date}|${lib.titleKey(e.title)}`));

  const reports = [];
  const byKey = new Map();
  let past = 0;
  let later = 0;
  let notices = 0; // "CLOSED", "Cancelled": calendar entries that aren't events
  for (const source of sources) {
    process.stdout.write(`Reading ${source.name} … `);
    const { report, events } = await collectSource(source);
    reports.push(report);
    for (const [raw, ctx] of events) {
      if (lib.isNotice(raw.title)) {
        notices++;
        continue;
      }
      const ev = lib.toSiteEvent(raw, ctx);
      const end = ev.endDate || ev.date;
      if (end < today) { past++; continue; }
      if (ev.date > until) { later++; continue; }
      const key = `${ev.date}|${lib.titleKey(ev.title)}`;
      if (!byKey.has(key)) byKey.set(key, { ...ev, status: listedKeys.has(key) ? "already listed" : "new" });
    }
    console.log(report.found ? `${report.found} found (${[...report.methods].join(", ")})` : report.needsReading.length ? "no machine-readable events" : report.structuredPages ? "events list read, nothing upcoming" : report.problems.length ? "couldn't read it (see Problems)" : "nothing read");
  }

  const single = [...byKey.values()];
  // Where each event is and how far from Stoneham; ones too far away to be local are set aside.
  console.log("\nFinding where the events are…");
  const { kept: events, far } = await places.placeCandidates(lib.collapseSeries(single), { userAgent: USER_AGENT, log: console.log });
  const out = {
    _about: "Written by scripts/events/collect.js. Candidates only: nothing here is on the site. Each needs a person to check it before it is listed.",
    generated: new Date().toISOString(),
    window: { from: today, to: until },
    counts: { dates: single.length, series: events.filter((e) => e.recurring).length, oneOff: events.filter((e) => !e.recurring).length, new: events.filter((e) => e.status === "new").length, alreadyListed: events.filter((e) => e.status !== "new").length, pastSkipped: past, beyondWindow: later, noticesSkipped: notices, tooFar: far.length },
    sources: reports.map((r) => ({ id: r.id, name: r.name, url: r.url, found: r.found, methods: [...r.methods], needsReading: r.needsReading, problems: r.problems })),
    events,
    tooFar: far.map((e) => ({ title: e.title, date: e.date, location: e.location, distanceMi: e.distanceMi, source: e.source && e.source.name })),
  };
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(out, null, 2) + "\n");

  console.log(`\n${single.length} upcoming dates (${today} to ${until}): ${out.counts.series} repeating series and ${out.counts.oneOff} one-off events.`);
  console.log(`${out.counts.new} new, ${out.counts.alreadyListed} already listed.`);
  if (past || later) console.log(`Skipped ${past} past and ${later} beyond the window.`);
  if (far.length) {
    console.log(`\nSet aside ${far.length} more than ${places.MAX_MILES} miles from Stoneham (check the source if these look local):`);
    for (const e of far) console.log(`  ${e.distanceMi} mi  ${e.title}  [${e.location}]`);
  }
  const fresh = events.filter((x) => x.status === "new");
  console.log("\nOne-off events:");
  for (const e of fresh.filter((x) => !x.recurring)) console.log(`  ${e.date}  ${e.title}  [${e.source.name}]`);
  console.log("\nRepeating:");
  for (const e of fresh.filter((x) => x.recurring)) console.log(`  ${e.recurring.text}${e.time ? `, ${e.time}` : ""}  ${e.title}  [${e.source.name}]`);
  const reading = reports.filter((r) => r.needsReading.length);
  if (reading.length) {
    console.log("\nNo machine-readable events (step 3 will read these):");
    for (const r of reading) for (const u of r.needsReading) console.log(`  ${r.name}: ${u}`);
  }
  const problems = reports.filter((r) => r.problems.length);
  if (problems.length) {
    console.log("\nProblems:");
    for (const r of problems) for (const p of r.problems) console.log(`  ${r.name}: ${p}`);
  }
  console.log(`\nWrote ${path.relative(ROOT, OUT_FILE)}`);
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

module.exports = { parseRobots, robotsAllows, get, USER_AGENT };
