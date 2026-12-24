// Tests for step 5: decisions, listings and merging into content/events.json.
const test = require("node:test");
const assert = require("node:assert/strict");
const { decisionKey, toListing, mergeIntoEvents } = require("./proposals");

const src = { name: "Bethel Area Chamber of Commerce", url: "https://www.bethelmaine.com/event-detail?e=1", method: "chamber events calendar" };
const oneOff = { id: "coaches-vs-cancer-2027-01-22", placeholder: true, title: "Coaches vs. Cancer", date: "2027-01-22", time: "6:00 PM – 9:00 PM", location: "Bethel", summary: "x", category: "community", description: "A fundraiser.", source: src, status: "new" };
const series = {
  id: "story-time-at-the-bethel-library-series", placeholder: true, title: "Story Time at the Bethel Library", date: "2026-12-23", endDate: "2027-01-13", time: "9:00 AM – 10:00 AM", location: "Bethel", category: "community", description: "", source: src, status: "new",
  recurring: { schedule: "Every Wednesday", text: "Every Wednesday, Dec 23 – Jan 13", count: 4, occurrences: ["2026-12-23", "2026-12-30", "2027-01-06", "2027-01-13"].map((date) => ({ date, time: "9:00 AM – 10:00 AM" })) },
};
const handWritten = { id: "winter-trail-day", placeholder: true, title: "Winter Trail Day", date: "2027-01-09", time: "", location: "Stoneham", category: "winter", description: "Sample" };

test("decision keys: a series by source and title, a one-off by date and title", () => {
  assert.match(decisionKey(series), /^series\|Bethel Area Chamber of Commerce\|story/);
  assert.equal(decisionKey({ ...series, date: "2027-02-03" }), decisionKey(series), "a series keeps its key as its dates move on");
  assert.match(decisionKey(oneOff), /^2027-01-22\|coaches/);
});

test("a kept listing: no sample flag, the source kept, a series with its schedule and dates", () => {
  const a = toListing(oneOff);
  assert.equal(a.placeholder, undefined);
  assert.deepEqual(a.source, { name: src.name, url: src.url });
  assert.equal(a.summary, src.name);
  const s = toListing(series, { title: "Story Time", category: "nonsense" });
  assert.equal(s.title, "Story Time");
  assert.equal(s.category, "community");
  assert.equal(s.schedule, "Every Wednesday");
  assert.deepEqual(s.dates, ["2026-12-23", "2026-12-30", "2027-01-06", "2027-01-13"]);
  assert.equal(s.endDate, "2027-01-13");
});

test("merging: add kept, drop skipped, refresh, leave hand-written entries alone", () => {
  const decisions = {
    [decisionKey(oneOff)]: { decision: "keep" },
    [decisionKey(series)]: { decision: "keep", edits: { title: "Story Time" } },
  };
  const first = mergeIntoEvents([handWritten], [oneOff, series], decisions, "2026-12-23");
  assert.deepEqual(first.report.added.sort(), ["Coaches vs. Cancer", "Story Time"]);
  assert.equal(first.events.length, 3);
  assert.ok(first.events.includes(handWritten));

  // Next week: the series has a new date; the fundraiser is now skipped.
  const later = { ...series, recurring: { ...series.recurring, occurrences: [...series.recurring.occurrences, { date: "2027-01-20" }] }, endDate: "2027-01-20" };
  const d2 = { ...decisions, [decisionKey(oneOff)]: { decision: "skip" } };
  const second = mergeIntoEvents(first.events, [oneOff, later], d2, "2026-12-30");
  assert.deepEqual(second.report.updated, ["Story Time"]);
  assert.deepEqual(second.report.removed, ["Coaches vs. Cancer (skipped)"]);
  assert.equal(second.events.find((e) => e.schedule).endDate, "2027-01-20");

  // Undecided candidates are not added.
  assert.equal(mergeIntoEvents([], [oneOff], {}, "2026-12-23").events.length, 0);
});

test("collected events go 14 days after they end; hand-written ones never", () => {
  const listed = [{ ...toListing(oneOff) }, { ...handWritten, date: "2026-01-01" }];
  const { events, report } = mergeIntoEvents(listed, [], {}, "2027-02-10");
  assert.deepEqual(report.removed, ["Coaches vs. Cancer (ended)"]);
  assert.equal(events.length, 1);
  assert.equal(mergeIntoEvents(listed, [], {}, "2027-02-04").events.length, 2, "still inside the 14 days");
});

test("a listing keeps its distance unless review moved it", () => {
  const c = { id: "x", title: "T", date: "2027-01-01", location: "6 Broad Street, Bethel", town: "Bethel", coordinates: { lat: 44.4, lng: -70.79 }, distanceMi: 8.1 };
  const kept = toListing(c);
  assert.strictEqual(kept.distanceMi, 8.1);
  assert.deepStrictEqual(kept.coordinates, c.coordinates);
  const moved = toListing(c, { location: "99 Main Street, Bethel" });
  assert.strictEqual(moved.distanceMi, undefined);
  assert.strictEqual(moved.coordinates, undefined);
  assert.strictEqual(toListing(c, { title: "New title" }).distanceMi, 8.1);
});
