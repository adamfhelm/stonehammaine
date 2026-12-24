// Step 5, the parts that decide what goes into content/events.json. No files, no network:
// review.js and apply.js do the reading and writing.
//
// Decisions live in content/event-decisions.json (committed), keyed so they survive
// later runs: a repeating series by its source and title (its dates move on every week),
// a one-off event by its date and title.
const lib = require("./lib");

const CATEGORIES = ["community", "winter"];
const KEEP_PAST_DAYS = 14; // collected events stay this long after they end, then go

function decisionKey(c) {
  return c.recurring ? `series|${(c.source && c.source.name) || ""}|${lib.titleKey(c.title)}` : `${c.date}|${lib.titleKey(c.title)}`;
}

// True when review edits gave the event a different location or town.
function movedBy(c, edits = {}) {
  return ("location" in edits && (edits.location || "") !== (c.location || "")) || ("town" in edits && (edits.town || "") !== (c.town || ""));
}

// The entry for content/events.json. Kept events are real (a person checked them), so
// they carry no `placeholder` flag; `source` names where the details came from.
function toListing(c, edits = {}) {
  const e = { ...c, ...edits };
  const listing = {
    id: c.id,
    title: e.title,
    date: c.date,
    ...(c.endDate && c.endDate !== c.date ? { endDate: c.endDate } : {}),
    time: e.time || "",
    location: e.location || "",
    summary: c.source ? c.source.name : "",
    category: CATEGORIES.includes(e.category) ? e.category : "community",
    town: e.town || "",
    interests: e.interests && e.interests.length ? e.interests : ["Community"],
    description: e.description || "",
    ...(e.host ? { host: e.host } : {}),
    ...(e.cost ? { cost: e.cost } : {}),
    ...(e.signUp ? { signUp: e.signUp } : {}),
    // Where it is and how far from Stoneham's town line (scripts/events/places.js). Left off
    // when the review changed the location or town: npm run events:apply looks the new one up.
    ...(c.coordinates && !movedBy(c, edits) ? { coordinates: c.coordinates } : {}),
    ...(typeof c.distanceMi === "number" && !movedBy(c, edits) ? { distanceMi: c.distanceMi } : {}),
  };
  if (c.recurring && !c.recurring.unclear) {
    listing.schedule = c.recurring.schedule;
    listing.dates = c.recurring.occurrences.map((o) => o.date);
  }
  if (c.source) listing.source = { name: c.source.name, url: c.source.url || c.source.foundOn || "" };
  return listing;
}

// Merge kept candidates into the events list. Hand-written entries (no `source`) are
// never touched. Collected entries are refreshed from the latest candidates, dropped if
// they were later skipped, and dropped KEEP_PAST_DAYS after they end. Entries no longer
// in the candidates (a later run didn't see them) stay until they end.
function mergeIntoEvents(events, candidates, decisions, today) {
  const cutoff = lib.addDays(today, -KEEP_PAST_DAYS);
  const byId = new Map(events.map((e) => [e.id, e]));
  const report = { added: [], updated: [], removed: [] };

  for (const c of candidates) {
    const d = decisions[decisionKey(c)];
    if (!d) continue;
    const existing = byId.get(c.id);
    if (existing && !existing.source) continue; // a hand-written entry with the same id wins
    if (d.decision === "skip") {
      if (existing) {
        byId.delete(c.id);
        report.removed.push(`${existing.title} (skipped)`);
      }
      continue;
    }
    const listing = toListing(c, d.edits);
    if (!existing) report.added.push(listing.title);
    else if (JSON.stringify(existing) !== JSON.stringify(listing)) report.updated.push(listing.title);
    byId.set(c.id, listing);
  }

  for (const [id, e] of byId) {
    if (e.source && lib.isNotice(e.title)) {
      byId.delete(id);
      report.removed.push(`${e.title} (a notice, not an event)`);
    } else if (e.source && (e.endDate || e.date) < cutoff) {
      byId.delete(id);
      report.removed.push(`${e.title} (ended)`);
    }
  }

  const list = [...byId.values()].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  return { events: list, report };
}

module.exports = { CATEGORIES, decisionKey, toListing, mergeIntoEvents };
