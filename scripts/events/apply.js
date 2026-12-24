#!/usr/bin/env node
/*
 * Events, step 5b: put the kept events on the site.
 *
 *   npm run events:apply              update content/events.json here, to look at and commit
 *   npm run events:apply -- --pr      do it on a new branch and open a pull request instead
 *   npm run events:apply -- --pr --dry-run   make that branch's commit and show it; push nothing
 *   npm run events:apply -- --pr --base main  (the pull request's target; default stonehammaine-dev)
 *
 * Kept events (npm run events:review) are added or refreshed with their latest details;
 * skipped ones are taken out; collected events go 14 days after they end. Entries you
 * wrote by hand (no "source") are never changed.
 *
 * --pr works in a separate temporary checkout of the target branch, so your working
 * folder and its uncommitted changes are left alone. It pushes only to the "stonehammaine"
 * remote, then opens the pull request with the GitHub CLI (gh) if it's signed in;
 * otherwise it prints the link to open it in the browser.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const lib = require("./lib");
const { mergeIntoEvents } = require("./proposals");
const places = require("./places");

const ROOT = path.join(__dirname, "..", "..");
const CANDIDATES = path.join(ROOT, ".cache", "events", "candidates.json");
const DECISIONS = path.join(ROOT, "content", "event-decisions.json");
const EVENTS_REL = path.join("content", "events.json");
const DECISIONS_REL = path.join("content", "event-decisions.json");
const PLACES_REL = path.join("content", "event-places.json"); // venues looked up by collect/read
const REMOTE = "stonehammaine";

function args() {
  const a = process.argv.slice(2);
  const opt = { pr: false, dryRun: false, base: "stonehammaine-dev" };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === "--pr") opt.pr = true;
    else if (a[i] === "--dry-run") opt.dryRun = true;
    else if (a[i] === "--base") opt.base = a[++i];
    else if (a[i] === "--help" || a[i] === "-h") {
      console.log(fs.readFileSync(__filename, "utf8").split("*/")[0]);
      process.exit(0);
    }
  }
  return opt;
}

const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

function summary(report) {
  const parts = [];
  if (report.added.length) parts.push(`${report.added.length} added`);
  if (report.updated.length) parts.push(`${report.updated.length} updated`);
  if (report.removed.length) parts.push(`${report.removed.length} removed`);
  return parts.join(", ");
}

function printReport(report) {
  for (const [label, list] of [["Added", report.added], ["Updated", report.updated], ["Removed", report.removed]]) {
    if (!list.length) continue;
    console.log(`${label}:`);
    for (const t of list) console.log(`  ${t}`);
  }
}

// Read events.json at `dir`, merge, write it back. Returns the report. Any event without a
// distance from Stoneham (a location changed in review, or one written by hand) gets its
// place looked up and saved first (scripts/events/places.js).
async function applyIn(dir, candidates, decisions, today) {
  const file = path.join(dir, EVENTS_REL);
  const events = JSON.parse(fs.readFileSync(file, "utf8"));
  const { events: merged, report } = mergeIntoEvents(events, candidates, decisions, today);
  const missing = merged.filter((e) => typeof e.distanceMi !== "number");
  let out = merged;
  if (missing.length) {
    console.log(`Finding where ${missing.length} event${missing.length === 1 ? " is" : "s are"}…`);
    const found = await places.locate(missing, { log: console.log });
    out = merged.map((e) => (typeof e.distanceMi === "number" ? e : places.withDistance(e, found)));
    const far = out.filter(places.tooFar);
    if (far.length) {
      console.log(`\nMore than ${places.MAX_MILES} miles from Stoneham (check these before merging):`);
      for (const e of far) console.log(`  ${e.distanceMi} mi  ${e.title}  [${e.location}]`);
    }
  }
  fs.writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
  return report;
}

function repoSlug() {
  const url = git(ROOT, "remote", "get-url", REMOTE);
  const m = /[:/]([^/:]+\/[^/]+?)(\.git)?$/.exec(url);
  return m ? m[1] : null;
}

async function openPr(opt, candidates, decisions, today) {
  git(ROOT, "fetch", REMOTE, opt.base);
  let branch = `events/${today}`;
  for (let n = 2; git(ROOT, "branch", "--list", branch) || git(ROOT, "ls-remote", "--heads", REMOTE, branch); n++) branch = `events/${today}-${n}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stoneham-events-"));
  git(ROOT, "worktree", "add", "-b", branch, dir, `${REMOTE}/${opt.base}`);
  let pushed = false;
  try {
    fs.copyFileSync(DECISIONS, path.join(dir, DECISIONS_REL));
    const placesFile = path.join(ROOT, PLACES_REL);
    if (fs.existsSync(placesFile)) fs.copyFileSync(placesFile, path.join(dir, PLACES_REL));
    const report = await applyIn(dir, candidates, decisions, today);
    if (fs.existsSync(placesFile)) fs.copyFileSync(placesFile, path.join(dir, PLACES_REL)); // with any looked up just now
    git(dir, "add", EVENTS_REL, DECISIONS_REL, ...(fs.existsSync(placesFile) ? [PLACES_REL] : []));
    if (!git(dir, "status", "--porcelain")) {
      console.log(`No changes to the events on ${opt.base}.`);
      return;
    }
    const title = `Events: ${summary(report) || "decisions updated"}`;
    git(dir, "commit", "-m", title);
    printReport(report);
    console.log(`\n${git(dir, "show", "--stat", "--format=%s", "HEAD")}`);
    if (opt.dryRun) {
      console.log("\nDry run: nothing pushed.");
      return;
    }
    git(dir, "push", "-u", REMOTE, branch);
    pushed = true;
    const slug = repoSlug();
    const body = [
      "Events found by the collector (npm run events:collect / events:read) and kept in npm run events:review.",
      "",
      ...["added", "updated", "removed"].flatMap((k) => (report[k].length ? [`**${k[0].toUpperCase() + k.slice(1)}**`, ...report[k].map((t) => `- ${t}`), ""] : [])),
      "Check the dates and details against each event's source link before merging.",
    ].join("\n");
    try {
      const url = execFileSync("gh", ["pr", "create", "--repo", slug, "--base", opt.base, "--head", branch, "--title", title, "--body", body], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
      console.log(`\nPull request: ${url}`);
    } catch (e) {
      console.log(`\nPushed ${branch}, but the GitHub CLI couldn't open the pull request (${(e.stderr || e.message).split("\n")[0]}).`);
      console.log(`Open it here: https://github.com/${slug}/compare/${opt.base}...${branch}?expand=1`);
    }
  } finally {
    git(ROOT, "worktree", "remove", "--force", dir);
    if (!pushed) git(ROOT, "branch", "-D", branch);
  }
}

async function main() {
  const opt = args();
  if (!fs.existsSync(CANDIDATES)) {
    console.error("Run npm run events:collect first.");
    process.exit(1);
  }
  if (!fs.existsSync(DECISIONS)) {
    console.error("No decisions yet: run npm run events:review first.");
    process.exit(1);
  }
  const { events: candidates } = JSON.parse(fs.readFileSync(CANDIDATES, "utf8"));
  const decisions = JSON.parse(fs.readFileSync(DECISIONS, "utf8")).decisions || {};
  const today = lib.todayISO();

  if (opt.pr) return openPr(opt, candidates, decisions, today);

  const report = await applyIn(ROOT, candidates, decisions, today);
  if (!summary(report)) {
    console.log("content/events.json is already up to date.");
    return;
  }
  printReport(report);
  console.log(`\nUpdated ${EVENTS_REL} (${summary(report)}). Look it over with npm run dev, then commit it with ${DECISIONS_REL}.`);
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e.stderr ? String(e.stderr) : e);
    process.exit(1);
  });
}
