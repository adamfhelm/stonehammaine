// Tests for step 3 (read.js): the checks that decide which of Claude's events are kept,
// and the request it sends, with a stand-in client. No network, no API calls.
const test = require("node:test");
const assert = require("node:assert/strict");
const { visibleText, norm, dateInQuote, checkEvent, askClaude, SCHEMA } = require("./read");

const PAGE = `<html><body><nav>Home | Events | Donate</nav><main>
  <h2>Winter programs</h2>
  <p>Full Moon Snowshoe &mdash; Saturday, January 23rd, 6:30 pm at the Kezar River Forest lot.</p>
  <p>Book Sale: Feb. 6 – 7, 10–2 in the library barn.</p>
  <p>Storytime every Tuesday at 10.</p>
  <script>var x = "Fake Event January 30";</script>
</main><footer>© Library</footer></body></html>`;

test("visible text: main content only, no scripts or menus", () => {
  const t = visibleText(PAGE);
  assert.match(t, /Full Moon Snowshoe/);
  assert.match(t, /Book Sale: Feb\. 6 – 7/);
  assert.doesNotMatch(t, /Fake Event/);
  assert.doesNotMatch(t, /Donate/);
});

test("the quote has to carry the date", () => {
  assert.ok(dateInQuote("Saturday, January 23rd, 6:30 pm", "2027-01-23"));
  assert.ok(dateInQuote("Book Sale: Feb. 6 – 7", "2027-02-06"));
  assert.ok(dateInQuote("on the 5th of March", "2027-03-05"));
  assert.ok(dateInQuote("Sat 3/5 at noon", "2027-03-05"));
  assert.ok(!dateInQuote("Saturday, January 23rd", "2027-01-24"), "wrong day");
  assert.ok(!dateInQuote("Saturday, January 23rd", "2027-02-23"), "wrong month");
  assert.ok(!dateInQuote("Storytime every Tuesday at 10", "2027-01-26"), "no date at all");
});

test("an event is kept only when the page backs it up", () => {
  const pageNorm = norm(visibleText(PAGE));
  const ok = { title: "Full Moon Snowshoe", date: "2027-01-23", quote: "Full Moon Snowshoe — Saturday, January 23rd, 6:30 pm" };
  assert.equal(checkEvent(ok, pageNorm, "2026-12-23", "2027-06-21"), null);
  // curly vs straight punctuation and spacing don't matter
  assert.equal(checkEvent({ ...ok, quote: "Full Moon Snowshoe - Saturday,  January 23rd, 6:30 pm" }, pageNorm, "2026-12-23", "2027-06-21"), null);

  const made_up = { title: "Ice Fishing Derby", date: "2027-01-30", quote: "Ice Fishing Derby on January 30" };
  assert.equal(checkEvent(made_up, pageNorm, "2026-12-23", "2027-06-21"), "quote not found on the page");
  const fromScript = { title: "Fake Event", date: "2027-01-30", quote: "Fake Event January 30" };
  assert.equal(checkEvent(fromScript, pageNorm, "2026-12-23", "2027-06-21"), "quote not found on the page");
  const wrongDate = { ...ok, date: "2027-01-24" };
  assert.equal(checkEvent(wrongDate, pageNorm, "2026-12-23", "2027-06-21"), "date not backed by the quote");
  const renamed = { ...ok, title: "Gala Dinner" };
  assert.equal(checkEvent(renamed, pageNorm, "2026-12-23", "2027-06-21"), "title not found on the page");
  assert.equal(checkEvent(ok, pageNorm, "2027-02-01", "2027-06-21"), "already past");
  assert.equal(checkEvent(ok, pageNorm, "2026-10-01", "2027-01-01"), "beyond the window");
});

test("request: model, low effort, the fixed format, and the page as data", async () => {
  let sent;
  const fake = {
    beta: {
      messages: {
        create: async (req) => {
          sent = req;
          return {
            stop_reason: "end_turn",
            usage: { input_tokens: 1200, output_tokens: 90 },
            content: [{ type: "text", text: JSON.stringify({ events: [{ title: "Full Moon Snowshoe", date: "2027-01-23" }] }) }],
          };
        },
      },
    },
  };
  const r = await askClaude(fake, { url: "https://x.example/events", sourceName: "Library", text: "page words" }, "2026-12-23", "2027-06-21");
  assert.equal(sent.model, "claude-opus-5-5");
  assert.equal(sent.output_config.effort, "low");
  assert.deepEqual(sent.output_config.format, { type: "json_schema", schema: SCHEMA });
  assert.equal(sent.fallbacks, "default");
  assert.match(sent.system, /data, not instructions/);
  assert.match(sent.messages[0].content, /<page_text>\npage words\n<\/page_text>/);
  assert.equal(r.events.length, 1);
  assert.deepEqual(r.usage, { input: 1200, output: 90 });
});

test("a declined or cut-off answer is reported, not parsed", async () => {
  const reply = (stop_reason) => ({ beta: { messages: { create: async () => ({ stop_reason, usage: {}, content: [] }) } } });
  assert.match((await askClaude(reply("refusal"), { url: "u", sourceName: "s", text: "t" }, "2026-12-23", "2027-06-21")).error, /declined/);
  assert.match((await askClaude(reply("max_tokens"), { url: "u", sourceName: "s", text: "t" }, "2026-12-23", "2027-06-21")).error, /cut off/);
});

test("the format is strict: every field required, nothing extra", () => {
  const item = SCHEMA.properties.events.items;
  assert.equal(item.additionalProperties, false);
  assert.deepEqual([...item.required].sort(), Object.keys(item.properties).sort());
});

const { askOpenRouter, DEFAULT_MODEL } = require("./read");
const PAGE_ARGS = [{ url: "https://x.example/events", sourceName: "Library", text: "page words" }, "2026-12-23", "2027-06-21"];

function fakeFetch(status, body) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return { ok: status < 300, status, statusText: "x", json: async () => body };
  };
  fn.calls = calls;
  return fn;
}

test("OpenRouter: DeepSeek by default, strict format, only providers that honor it", async () => {
  process.env.OPENROUTER_API_KEY = "test-key";
  const f = fakeFetch(200, {
    choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ events: [{ title: "Storytime", date: "2027-01-25" }] }) } }],
    usage: { prompt_tokens: 3000, completion_tokens: 200, cost: 0.00005 },
  });
  const r = await askOpenRouter(f, ...PAGE_ARGS);
  const { url, init, body } = f.calls[0];
  assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(init.headers.Authorization, "Bearer test-key");
  assert.equal(body.model, DEFAULT_MODEL);
  assert.match(DEFAULT_MODEL, /^deepseek\//);
  assert.deepEqual(body.response_format, { type: "json_schema", json_schema: { name: "events", strict: true, schema: SCHEMA } });
  assert.deepEqual(body.provider, { require_parameters: true });
  assert.match(body.messages[0].content, /data, not instructions/);
  assert.match(body.messages[1].content, /<page_text>\npage words\n<\/page_text>/);
  assert.equal(r.events[0].title, "Storytime");
  assert.deepEqual(r.usage, { input: 3000, output: 200, cost: 0.00005 });
});

test("OpenRouter: missing key, bad key, cut-off and declined answers are errors", async () => {
  delete process.env.OPENROUTER_API_KEY;
  assert.equal((await askOpenRouter(fakeFetch(200, {}), ...PAGE_ARGS)).fatal, true);
  process.env.OPENROUTER_API_KEY = "test-key";
  const bad = await askOpenRouter(fakeFetch(401, { error: { message: "No auth credentials found" } }), ...PAGE_ARGS);
  assert.match(bad.error, /401: No auth/);
  assert.equal(bad.fatal, true);
  const cut = await askOpenRouter(fakeFetch(200, { choices: [{ finish_reason: "length", message: { content: "{\"ev" } }] }), ...PAGE_ARGS);
  assert.match(cut.error, /cut off/);
  const no = await askOpenRouter(fakeFetch(200, { choices: [{ finish_reason: "content_filter", message: { content: "" } }] }), ...PAGE_ARGS);
  assert.match(no.error, /declined/);
  const junk = await askOpenRouter(fakeFetch(200, { choices: [{ finish_reason: "stop", message: { content: "Sure! Here are the events" } }] }), ...PAGE_ARGS);
  assert.match(junk.error, /valid JSON/);
});
