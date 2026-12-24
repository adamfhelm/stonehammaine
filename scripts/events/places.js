#!/usr/bin/env node
/*
 * Events collector: where each event is, and how far it is from Stoneham.
 *
 *   npm run events:places               add coordinates and distances to content/events.json
 *   npm run events:places -- --offline  use only saved places (no lookups)
 *
 * The collect and read steps call locate() too, so every candidate arrives with
 * `coordinates` and `distanceMi`, and candidates too far away to be local (MAX_MILES, as the
 * crow flies) are set aside with the reason instead of proposed.
 *
 * Distance is the straight line from the event to the nearest point of Stoneham's town line
 * (content/stoneham.json), so an event in Stoneham is 0. Not driving distance.
 *
 * Venues are looked up once with OpenStreetMap's Nominatim (its usage policy: an identifying
 * user agent, at most one request a second, results cached) and saved in
 * content/event-places.json, committed with the site, so a venue is never looked up twice.
 * A wrong or missing match can be fixed by hand there: an entry with "fixed": true is never
 * replaced. When the address can't be found, the town is used instead ("precision": "town").
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const PLACES_FILE = path.join(ROOT, "content", "event-places.json");
const EVENTS_FILE = path.join(ROOT, "content", "events.json");
const STONEHAM = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "stoneham.json"), "utf8"));

const MAX_MILES = 45; // farther than this (straight line from the town line) isn't local
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const PAUSE_MS = 1100;
const STATES = { ny: "New York", "new york": "New York", nh: "New Hampshire", "new hampshire": "New Hampshire", vt: "Vermont", vermont: "Vermont", ma: "Massachusetts", massachusetts: "Massachusetts" };

// ---------- distance ----------

const MI_PER_DEG_LAT = 69.05;
const toXY = (lat, lng) => [lng * MI_PER_DEG_LAT * Math.cos((44.27 * Math.PI) / 180), lat * MI_PER_DEG_LAT];

function inside(lat, lng, ring) {
  let yes = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ai, bi] = ring[i];
    const [aj, bj] = ring[j];
    if (ai > lat !== aj > lat && lng < ((bj - bi) * (lat - ai)) / (aj - ai) + bi) yes = !yes;
  }
  return yes;
}

// Miles from (lat, lng) to the nearest point of Stoneham's town line; 0 inside the town.
function distanceMiles(lat, lng, ring = STONEHAM.boundary) {
  if (inside(lat, lng, ring)) return 0;
  const [px, py] = toXY(lat, lng);
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = toXY(...ring[i]);
    const [bx, by] = toXY(...ring[(i + 1) % ring.length]);
    const dx = bx - ax;
    const dy = by - ay;
    const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
    best = Math.min(best, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return best;
}

// ---------- what to look up ----------

// The state an address names, when it isn't Maine ("…, Waterford, NY, 12188").
function stateOf(location) {
  const m = String(location || "").toLowerCase().match(/(?:^|[,\s])(ny|nh|vt|ma|new york|new hampshire|vermont|massachusetts)(?=[\s,.]|\d|$)/);
  return m ? STATES[m[1]] : "Maine";
}

// The street address in a location ("Charlotte Hobbs Memorial Library, 227 Main Street Lovell, ME"
// → "227 Main Street Lovell"), or "" when it has none.
function streetOf(location) {
  const text = String(location || "").replace(/^[-–\s]+/, "");
  const m = text.match(/\b\d+[A-Z]?\s+[A-Za-z].*$/);
  if (!m || m[0].length > 90) return "";
  return m[0].replace(/,?\s*(ME|Maine|NY|NH|VT|MA)\b.*$/i, "").replace(/,?\s*\d{5}(-\d{4})?\s*$/, "").trim();
}

// Hand-made sample events (placeholder: true) are in Stoneham.
function townFor(e) {
  return e.town || (e.placeholder ? "Stoneham" : "");
}

// The key an event's place is saved under: its location and town, as written.
function placeKey(e) {
  return `${String(e.location || "").trim().toLowerCase()}|${townFor(e).toLowerCase()}`;
}

// The searches to try, most precise first.
function queries(e) {
  const town = townFor(e);
  const state = stateOf(e.location);
  const street = streetOf(e.location);
  const out = [];
  if (street) out.push({ q: `${street}${town && !street.toLowerCase().includes(town.toLowerCase()) ? `, ${town}` : ""}, ${state}`, precision: "address" });
  const name = String(e.location || "").split(",")[0].trim();
  if (!street && name && name.length < 60 && stateOf(name) === "Maine" && !/^(community center|town office|trailhead|tbd|online)/i.test(name)) {
    out.push({ q: `${name}${town ? `, ${town}` : ""}, ${state}`, precision: "venue" });
  }
  if (town) out.push({ q: `${town}, ${state}`, precision: "town" });
  return out;
}

// ---------- looking up ----------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function nominatim(q, userAgent) {
  const url = `${NOMINATIM}?format=jsonv2&limit=1&countrycodes=us&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { "User-Agent": userAgent, Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  const [hit] = await res.json();
  return hit ? { lat: Number(Number(hit.lat).toFixed(5)), lng: Number(Number(hit.lon).toFixed(5)), label: hit.display_name } : null;
}

function readPlaces() {
  try {
    return JSON.parse(fs.readFileSync(PLACES_FILE, "utf8"));
  } catch {
    return { _about: "Where event venues are, for distances from Stoneham. Written by scripts/events/places.js; an entry with \"fixed\": true was set by hand and is never replaced.", places: {} };
  }
}

function writePlaces(data) {
  const places = Object.fromEntries(Object.entries(data.places).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(PLACES_FILE, JSON.stringify({ ...data, places }, null, 2) + "\n");
}

// Find (or look up and save) the place of every event. Returns the places, keyed by placeKey.
async function locate(events, { offline = false, userAgent, log = () => {} } = {}) {
  const data = readPlaces();
  let looked = 0;
  for (const e of events) {
    const key = placeKey(e);
    if (data.places[key] || offline) continue;
    let found = null;
    for (const { q, precision } of queries(e)) {
      if (looked++) await sleep(PAUSE_MS);
      try {
        const hit = await nominatim(q, userAgent || require("./collect").USER_AGENT);
        if (hit) {
          found = { ...hit, precision, query: q };
          break;
        }
      } catch (err) {
        log(`  couldn't look up "${q}": ${err.message}`);
        break;
      }
    }
    if (found) {
      data.places[key] = found;
      log(`  ${e.location || townFor(e)} → ${found.precision}: ${found.label}`);
    } else {
      log(`  ${e.location || "(no location)"}: not found`);
    }
  }
  if (looked) writePlaces(data);
  return data.places;
}

// The event with `coordinates` and `distanceMi` (one decimal) from its saved place.
function withDistance(e, places) {
  const p = places[placeKey(e)];
  if (!p) return e;
  return { ...e, coordinates: { lat: p.lat, lng: p.lng }, distanceMi: Math.round(distanceMiles(p.lat, p.lng) * 10) / 10 };
}

const tooFar = (e) => typeof e.distanceMi === "number" && e.distanceMi > MAX_MILES;

// For the collect and read steps: give each candidate its place and distance, and set aside
// the ones too far away to be local. Returns { kept, far }.
async function placeCandidates(events, opts = {}) {
  const places = await locate(events, opts);
  const all = events.map((e) => withDistance(e, places));
  return { kept: all.filter((e) => !tooFar(e)), far: all.filter(tooFar) };
}

// ---------- npm run events:places ----------

async function main() {
  const offline = process.argv.includes("--offline");
  const events = JSON.parse(fs.readFileSync(EVENTS_FILE, "utf8"));
  console.log(offline ? "Using saved places only." : "Looking up new venues (OpenStreetMap Nominatim, one a second)…");
  const places = await locate(events, { offline, log: console.log });
  const out = events.map((e) => withDistance(e, places));
  fs.writeFileSync(EVENTS_FILE, JSON.stringify(out, null, 2) + "\n");
  const missing = out.filter((e) => typeof e.distanceMi !== "number");
  const far = out.filter(tooFar);
  console.log(`\n${out.length - missing.length} of ${out.length} events have a distance from Stoneham.`);
  if (missing.length) console.log(`No place found for: ${missing.map((e) => e.title).join("; ")}`);
  if (far.length) {
    console.log(`\nMore than ${MAX_MILES} miles from Stoneham (check these):`);
    for (const e of far) console.log(`  ${e.distanceMi} mi  ${e.title}  [${e.location}]`);
  }
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

module.exports = { MAX_MILES, distanceMiles, stateOf, streetOf, placeKey, queries, locate, withDistance, tooFar, placeCandidates };
