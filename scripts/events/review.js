#!/usr/bin/env node
/*
 * Events, step 5a: decide which collected events go on the site.
 *
 *   npm run events:review                 go through every listing not yet decided
 *   npm run events:review -- --list       print them with their ids, decide nothing
 *   npm run events:review -- --keep id1,id2 --skip id3   decide without the prompts
 *   npm run events:review -- --redo       go through the decided ones again too
 *   npm run events:review -- --keep-all   keep every listing not yet decided (earlier skips stay)
 *
 * For each listing: k keep · e edit, then keep · s skip · l later · o open the event page
 * in your browser (to see the details, or the flyer some sources post instead) · q quit.
 * Answers are saved as you go to content/event-decisions.json, which is committed, so
 * a skipped event doesn't come back on the next run and a kept series stays kept as
 * its dates move on. Then run npm run events:apply to put the kept ones on the site.
 */
const fs = require("fs");
const path = require("path");
const readline = require("readline/promises");
const { execFile } = require("child_process");
const { decisionKey, CATEGORIES } = require("./proposals");

const ROOT = path.join(__dirname, "..", "..");
const CANDIDATES = path.join(ROOT, ".cache", "events", "candidates.json");
const DECISIONS = path.join(ROOT, "content", "event-decisions.json");

function loadDecisions() {
  if (!fs.existsSync(DECISIONS)) return {};
  return JSON.parse(fs.readFileSync(DECISIONS, "utf8")).decisions || {};
}

function saveDecisions(decisions) {
  const sorted = Object.fromEntries(Object.entries(decisions).sort(([a], [b]) => a.localeCompare(b)));
  const doc = {
    _about: "Which collected events go on the site. Written by npm run events:review; read by npm run events:apply. Keys: a series by source and title, a one-off event by date and title.",
    decisions: sorted,
  };
  fs.writeFileSync(DECISIONS, JSON.stringify(doc, null, 2) + "\n");
}

function when(c) {
  if (c.recurring && c.recurring.unclear) return `${c.recurring.count} entries between ${c.date} and ${c.endDate}; the source's dates don't make a clear schedule`;
  if (c.recurring) return `${c.recurring.text} (${c.recurring.count} dates)`;
  return c.endDate && c.endDate !== c.date ? `${c.date} to ${c.endDate}` : c.date;
}

function show(c, i, n) {
  const lines = [
    "",
    `[${i}/${n}] ${c.title}${c.recurring ? "   (repeating)" : ""}`,
    `  When:  ${when(c)}${c.time ? ` · ${c.time}` : ""}`,
    `  Where: ${c.location || "(not given)"}`,
  ];
  if (c.host) lines.push(`  Host:  ${c.host}`);
  if (c.cost) lines.push(`  Cost:  ${c.cost}`);
  if (c.signUp) lines.push(`  Sign up: ${c.signUp}`);
  lines.push(`  About: ${!c.description ? "(no description)" : c.description.length > 300 ? c.description.slice(0, 297) + "…" : c.description}`);
  lines.push(`  From:  ${c.source.name}  ${c.source.url || ""}`);
  const notes = [...new Set(c.source.notes || [])];
  if (notes.length) lines.push(`  ⚠ ${notes.join("\n  ⚠ ")}`);
  if (c.source.quote) lines.push(`  Quote: "${c.source.quote}"`);
  console.log(lines.join("\n"));
}

async function edit(rl, c) {
  const ask = async (label, value) => {
    const a = (await rl.question(`  ${label} [${value || ""}]: `)).trim();
    return a === "" ? value : a === "-" ? "" : a;
  };
  console.log("  Press Enter to keep a value, or type - to clear it.");
  const edits = {
    title: await ask("Title", c.title),
    time: await ask("Time", c.time),
    location: await ask("Where", c.location),
    description: await ask("About", c.description),
  };
  let cat = await ask(`Category (${CATEGORIES.join("/")})`, c.category);
  if (!CATEGORIES.includes(cat)) cat = c.category;
  edits.category = cat;
  // Only what changed.
  return Object.fromEntries(Object.entries(edits).filter(([k, v]) => v !== (c[k] || "")));
}

function args() {
  const a = process.argv.slice(2);
  const opt = { list: false, redo: false, keepAll: false, keep: [], skip: [] };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === "--list") opt.list = true;
    else if (a[i] === "--redo") opt.redo = true;
    else if (a[i] === "--keep-all") opt.keepAll = true;
    else if (a[i] === "--keep") opt.keep = a[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a[i] === "--skip") opt.skip = a[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a[i] === "--help" || a[i] === "-h") {
      console.log(fs.readFileSync(__filename, "utf8").split("*/")[0]);
      process.exit(0);
    }
  }
  return opt;
}

async function main() {
  const opt = args();
  if (!fs.existsSync(CANDIDATES)) {
    console.error("Run npm run events:collect (and events:read) first.");
    process.exit(1);
  }
  const { events: candidates } = JSON.parse(fs.readFileSync(CANDIDATES, "utf8"));
  const decisions = loadDecisions();
  const today = new Date().toISOString().slice(0, 10);
  const pending = candidates.filter((c) => c.status === "new" && (opt.redo || !decisions[decisionKey(c)]));

  if (opt.list) {
    for (const c of candidates) {
      const d = decisions[decisionKey(c)];
      console.log(`${(d ? d.decision : "undecided").padEnd(9)}  ${c.id.padEnd(48)}  ${when(c)}  ${c.title}`);
    }
    return;
  }

  if (opt.keepAll) {
    const undecided = candidates.filter((c) => !decisions[decisionKey(c)]);
    for (const c of undecided) decisions[decisionKey(c)] = { decision: "keep", title: c.title, decided: today, all: true };
    saveDecisions(decisions);
    console.log(`Kept ${undecided.length} listings. Next: npm run events:apply`);
    return;
  }

  if (opt.keep.length || opt.skip.length) {
    const byId = new Map(candidates.map((c) => [c.id, c]));
    for (const [ids, decision] of [[opt.keep, "keep"], [opt.skip, "skip"]]) {
      for (const id of ids) {
        const c = byId.get(id);
        if (!c) {
          console.error(`No listing with id ${id} (see --list)`);
          continue;
        }
        decisions[decisionKey(c)] = { decision, title: c.title, decided: today };
        console.log(`${decision}: ${c.title}`);
      }
    }
    saveDecisions(decisions);
    return;
  }

  if (!pending.length) {
    console.log("Nothing new to review. Run npm run events:apply to update the site's events.");
    return;
  }
  console.log(`${pending.length} listings to review. k keep · e edit, then keep · s skip · l later · o open the event page · q quit`);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let kept = 0;
  let skipped = 0;
  try {
    for (let i = 0; i < pending.length; i++) {
      const c = pending[i];
      show(c, i + 1, pending.length);
      let answer = "";
      while (!["k", "e", "s", "l", "q"].includes(answer)) {
        answer = (await rl.question("  Keep, edit, skip, later, open the page or quit? [k/e/s/l/o/q] ")).trim().toLowerCase().slice(0, 1);
        if (answer === "o" && /^https?:\/\//.test(c.source.url || "")) {
          execFile("open", [c.source.url], () => {}); // macOS: the default browser
          console.log("  Opened in your browser.");
        }
      }
      if (answer === "q") break;
      if (answer === "l") continue;
      const d = { decision: answer === "s" ? "skip" : "keep", title: c.title, decided: today };
      if (answer === "e") {
        const edits = await edit(rl, c);
        if (Object.keys(edits).length) d.edits = edits;
      }
      decisions[decisionKey(c)] = d;
      saveDecisions(decisions); // after every answer, so quitting loses nothing
      if (d.decision === "keep") kept++;
      else skipped++;
    }
  } finally {
    rl.close();
  }
  console.log(`\nKept ${kept}, skipped ${skipped}. Saved to ${path.relative(ROOT, DECISIONS)}.`);
  console.log("Next: npm run events:apply");
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
