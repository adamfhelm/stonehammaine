// Tests for the events collector's parsers (npm run events:test). No network.
const test = require("node:test");
const assert = require("node:assert/strict");
const lib = require("./lib");

test("calendar feed: Eastern time, UTC, all-day, folded lines, cancelled", () => {
  const ics = [
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT",
    "SUMMARY:Full Moon Snowshoe",
    "DTSTART;TZID=America/New_York:20270122T183000",
    "DTEND;TZID=America/New_York:20270122T200000",
    "LOCATION:Kezar River Forest\\, Fern Drive",
    "DESCRIPTION:Bring snowshoes. Hot cocoa after",
    "  at the lot.",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "SUMMARY:Concert",
    "DTSTART:20270206T000000Z",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "SUMMARY:Craft Fair",
    "DTSTART;VALUE=DATE:20270313",
    "DTEND;VALUE=DATE:20270315",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "SUMMARY:Called off",
    "DTSTART;VALUE=DATE:20270314",
    "STATUS:CANCELLED",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const [snowshoe, concert, fair, ...rest] = lib.parseIcs(ics);
  assert.equal(rest.length, 0, "cancelled events are dropped");
  assert.deepEqual(snowshoe.start, { date: "2027-01-22", time: "18:30" });
  assert.equal(snowshoe.location, "Kezar River Forest, Fern Drive");
  assert.equal(snowshoe.description, "Bring snowshoes. Hot cocoa after at the lot.");
  // midnight UTC on Feb 6 is 7 PM on Feb 5 in Maine
  assert.deepEqual(concert.start, { date: "2027-02-05", time: "19:00" });
  // an all-day DTEND is exclusive: the 13th through the 14th
  assert.equal(fair.allDay, true);
  assert.equal(fair.end.date, "2027-03-14");

  const site = lib.toSiteEvent(snowshoe, { name: "Greater Lovell Land Trust", url: "https://example.org/events", method: "calendar feed" });
  assert.equal(site.time, "6:30 PM – 8:00 PM");
  assert.equal(site.category, "winter");
  assert.equal(site.placeholder, true);
  assert.equal(site.id, "full-moon-snowshoe-2027-01-22");
  assert.equal(lib.toSiteEvent(fair, { name: "X", url: "u", method: "m" }).endDate, "2027-03-14");
});

test("event data on a page: @graph, offsets, place, cancelled", () => {
  const html = `<html><head><script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", name: "Gallery" },
      {
        "@type": "MusicEvent",
        name: "Jazz on the Lawn",
        startDate: "2027-07-10T17:00:00-04:00",
        endDate: "2027-07-10T19:00:00-04:00",
        location: { "@type": "Place", name: "Harvest Gold Gallery", address: { addressLocality: "Center Lovell", addressRegion: "ME" } },
        description: "<p>Live jazz &amp; snacks.</p>",
        url: "/events/jazz",
      },
      { "@type": "Event", name: "Cancelled thing", startDate: "2027-07-11", eventStatus: "https://schema.org/EventCancelled" },
    ],
  })}</script></head><body></body></html>`;
  const events = lib.parseJsonLdEvents(html, "https://gallery.example/");
  assert.equal(events.length, 1);
  const [jazz] = events;
  assert.deepEqual(jazz.start, { date: "2027-07-10", time: "17:00" });
  assert.equal(jazz.location, "Harvest Gold Gallery, Center Lovell, ME");
  assert.equal(jazz.description, "Live jazz & snacks.");
  assert.equal(jazz.url, "https://gallery.example/events/jazz");
  assert.equal(lib.toSiteEvent(jazz, { name: "G", url: "u", method: "m" }).time, "5:00 PM – 7:00 PM");
});

test("malformed event data is skipped, not fatal", () => {
  const html = '<script type="application/ld+json">{ not json</script>';
  assert.deepEqual(lib.parseJsonLdEvents(html, "https://x.example/"), []);
});

test("WordPress events calendar feed", () => {
  const json = {
    events: [
      { title: "Trivia Night", start_date: "2027-02-11 19:00:00", end_date: "2027-02-11 21:00:00", all_day: false, url: "https://x.example/event/trivia/", venue: { venue: "The Lodge", city: "Lovell" }, excerpt: "<p>Teams of 4</p>" },
      { title: "Winter Carnival", start_date: "2027-02-20 00:00:00", end_date: "2027-02-21 23:59:59", all_day: true, venue: [] },
    ],
  };
  const [trivia, carnival] = lib.parseTribeEvents(json);
  assert.deepEqual(trivia.start, { date: "2027-02-11", time: "19:00" });
  assert.equal(trivia.location, "The Lodge, Lovell");
  assert.equal(trivia.description, "Teams of 4");
  assert.deepEqual(carnival.start, { date: "2027-02-20", time: null });
  assert.equal(lib.toSiteEvent(carnival, { name: "L", url: "u", method: "m" }).endDate, "2027-02-21");
});

test("Squarespace events page feed", () => {
  const start = Date.UTC(2027, 5, 5, 14, 0); // 10 AM in Maine (EDT)
  const json = { upcoming: [{ title: "Paddling Kezar Lake", startDate: start, endDate: start + 2 * 3600e3, fullUrl: "/calendar-events/paddle", location: { addressTitle: "Narrows boat launch" } }] };
  const [paddle] = lib.parseSquarespaceEvents(json, "https://trust.example/calendar-events");
  assert.deepEqual(paddle.start, { date: "2027-06-05", time: "10:00" });
  assert.equal(paddle.url, "https://trust.example/calendar-events/paddle");
  assert.equal(lib.toSiteEvent(paddle, { name: "T", url: "u", method: "m" }).time, "10:00 AM – 12:00 PM");
});

test("finding feeds and events pages", () => {
  const html = `
    <link rel="alternate" type="text/calendar" href="/events/?ical=1">
    <a href="webcal://cal.example.org/feed.ics">Subscribe</a>
    <a href="/upcoming-events">What's happening</a>
    <a href="/about">About</a>
    <a href="https://other.example/events">Elsewhere</a>
    <div class="tribe-events-calendar"></div>`;
  const d = lib.discover(html, "https://site.example/");
  assert.deepEqual(d.feeds.sort(), ["https://cal.example.org/feed.ics", "https://site.example/events/?ical=1"]);
  assert.deepEqual(d.eventPages, ["https://site.example/upcoming-events"]);
  assert.equal(d.tribe, true);
});

test("robots.txt: wildcards, $, Allow, and the right group", () => {
  const { parseRobots, robotsAllows } = require("./collect");
  const rules = parseRobots(`
User-agent: GPTBot
User-agent: ClaudeBot
Disallow: /

User-agent: *
Disallow: /api/
Allow: /api/ui-extensions/
Disallow:/*?format=json
Disallow: /account$
`);
  assert.equal(robotsAllows(rules, "/"), true, "the AI-bot group doesn't apply to us");
  assert.equal(robotsAllows(rules, "/calendar-events"), true);
  assert.equal(robotsAllows(rules, "/calendar-events?format=json"), false);
  assert.equal(robotsAllows(rules, "/api/x"), false);
  assert.equal(robotsAllows(rules, "/api/ui-extensions/a"), true);
  assert.equal(robotsAllows(rules, "/account"), false);
  assert.equal(robotsAllows(rules, "/account/settings"), true);
  assert.equal(robotsAllows(parseRobots("User-agent: *\nDisallow: /"), "/events"), false);
});

test("site name trimmed from titles; a PO Box is not a place", () => {
  const raw = { title: "First Day Hike — Greater Lovell Land Trust", start: { date: "2027-01-01", time: "10:00" }, end: null, allDay: false, location: "Greater Lovell Land Trust, PO Box 225 Lovell, ME, 04051", description: "" };
  const e = lib.toSiteEvent(raw, { name: "Greater Lovell Land Trust", url: "u", method: "m" });
  assert.equal(e.title, "First Day Hike");
  assert.equal(e.id, "first-day-hike-2027-01-01");
  assert.equal(e.location, "");
  assert.ok(e.source.notes.some((n) => /meeting place/.test(n)));
  const keep = lib.toSiteEvent({ ...raw, title: "Hike to Pleasant Point - with snacks", location: "Fern Drive lot" }, { name: "GLLT", url: "u", method: "m" });
  assert.equal(keep.title, "Hike to Pleasant Point - with snacks");
  assert.equal(keep.location, "Fern Drive lot");
});

test("Squarespace events list: exact times from the calendar link, places, past skipped", () => {
  const item = (cls, title, href, gdates, extra = "") => `
    <article class="eventlist-event ${cls}">
      <h1 class="eventlist-title"><a href="${href}" class="eventlist-title-link">${title}</a></h1>
      <ul class="eventlist-meta event-meta">
        <li class="eventlist-meta-item eventlist-meta-date"><time class="event-date" datetime="2027-01-23">Saturday, January 23, 2027</time></li>
        <li class="eventlist-meta-item eventlist-meta-time"><span class="event-time-localized"><time class="event-time-localized-start" datetime="2027-01-23">6:30 PM</time><time class="event-time-localized-end" datetime="2027-01-23">8:00 PM</time></span></li>
        <li class="eventlist-meta-item eventlist-meta-address">The Waterford Inne <a href="http://maps.google.com?q=258 Chadbourne Road Waterford, ME, 04088 United States" class="eventlist-meta-address-maplink">(map)</a></li>
        <li class="eventlist-meta-item eventlist-meta-export"><a href="http://www.google.com/calendar/event?action=TEMPLATE&text=x&dates=${gdates}" class="eventlist-meta-export-google">Google Calendar</a></li>
      </ul>
      <div class="eventlist-description"><script>ignored()</script><p>Music in the barn.</p></div>${extra}
    </article>`;
  const html = `<html><body>
    ${item("eventlist-event--upcoming", "Barn Concert", "/events/barn-concert", "20270123T233000Z/20270124T010000Z")}
    ${item("eventlist-event--upcoming", "Winter Market", "/events/market", "20270213/20270215")}
    ${item("eventlist-event--past", "Old Show", "/events/old", "20261003T210000Z/20261003T220000Z")}
  </body></html>`;
  const [concert, market, ...rest] = lib.parseSquarespaceList(html, "https://inn.example/events");
  assert.equal(rest.length, 0, "past events skipped");
  assert.deepEqual(concert.start, { date: "2027-01-23", time: "18:30" });
  assert.deepEqual(concert.end, { date: "2027-01-23", time: "20:00" });
  assert.equal(concert.location, "The Waterford Inne, 258 Chadbourne Road Waterford, ME");
  assert.equal(concert.description, "Music in the barn.");
  assert.equal(concert.url, "https://inn.example/events/barn-concert");
  assert.equal(market.allDay, true);
  assert.deepEqual(market.end, { date: "2027-02-14", time: null });
  const site = lib.toSiteEvent(market, { name: "The Waterford Inne", url: "u", method: "m" });
  assert.equal(site.endDate, "2027-02-14");
  assert.equal(site.time, "");
});

test("Squarespace list without a calendar link falls back to the visible date and times", () => {
  const html = `<article class="eventlist-event eventlist-event--upcoming">
    <a class="eventlist-title-link" href="/e/storytime">Storytime</a>
    <time class="event-date" datetime="2027-01-25">Monday, January 25, 2027</time>
    <time class="event-time-localized-start">10:00 AM</time><time class="event-time-localized-end">11:00 AM</time>
  </article>`;
  const [st] = lib.parseSquarespaceList(html, "https://lib.example/programs");
  assert.deepEqual(st.start, { date: "2027-01-25", time: "10:00" });
  assert.equal(lib.toSiteEvent(st, { name: "L", url: "u", method: "m" }).time, "10:00 AM – 11:00 AM");
});

test("closure and cancellation notices aren't events", () => {
  for (const t of ["CLOSED", "Presidents' Day—CLOSED", "Library Closed", "Cancelled", "Book Club (Cancelled)", "Storytime - postponed", "Closed for the holiday", "Suds is Closed today!", "Barker Mountain Bikes WInter Hours"]) assert.ok(lib.isNotice(t), t);
  for (const t of ["Closed Loop Trail Walk", "Storytime", "Happy Hours Trivia Night", "Winter Market", "Closing Reception: Kristen Dill"]) assert.ok(!lib.isNotice(t), t);
});

test("ChamberMate chamber calendar: UTC times to Maine time, all-day entries, places", () => {
  assert.ok(lib.isChambermate(`<script>window.__isPrerender = navigator.userAgent.includes('RSSM-Prerender');</script><script src="/envConfig.js"></script>`));
  const json = { data: { events: [
    { eventName: "Four Days of Thanks at Sunday River", startDateTime: "2026-12-23T13:00:00", endDateTime: "2026-12-23T21:00:00", noTimes: false, noEndTime: false,
      address: { name: null, street1: null, city: "Newry" }, eventDescription: "A day for veterans.", eventDetailUrl: "https://www.bethelmaine.com/event-detail?e=abc" },
    { eventName: "Christmas Break Open Gym", startDateTime: "2026-12-22T17:00:00", endDateTime: "2027-01-02T17:00:00", noTimes: true,
      address: { name: "Gould Fieldhouse", street1: "Church Street", city: "Bethel" }, eventDetailUrl: "u2" },
    { eventName: "", startDateTime: "2026-12-23T13:00:00" },
  ] } };
  const [thanks, gym, ...rest] = lib.parseChambermateEvents(json);
  assert.equal(rest.length, 0);
  assert.deepEqual(thanks.start, { date: "2026-12-23", time: "08:00" });
  assert.deepEqual(thanks.end, { date: "2026-12-23", time: "16:00" });
  assert.equal(thanks.location, "Newry");
  assert.equal(gym.allDay, true);
  assert.deepEqual(gym.start, { date: "2026-12-22", time: null });
  assert.deepEqual(gym.end, { date: "2027-01-02", time: null });
  assert.equal(gym.location, "Gould Fieldhouse, Church Street, Bethel");
  assert.equal(lib.toSiteEvent(thanks, { name: "Bethel", url: "u", method: "m" }).time, "8:00 AM – 4:00 PM");
});

test("schedules: weekly, every other week, monthly, several days", () => {
  assert.equal(lib.describeSchedule(["2026-12-23", "2026-12-30", "2027-01-06", "2027-01-13"]), "Every Wednesday");
  assert.equal(lib.describeSchedule(["2027-01-05", "2027-01-19", "2027-02-02", "2027-02-16"]), "Every other Tuesday");
  assert.equal(lib.describeSchedule(["2027-01-11", "2027-02-08", "2027-03-08", "2027-04-12"]), "Second Monday of the month");
  assert.equal(lib.describeSchedule(["2027-01-05", "2027-01-07", "2027-01-12", "2027-01-14"]), "Tuesdays and Thursdays");
  assert.equal(lib.describeSchedule(["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-11"]), "Weekdays");
  const everyDay = Array.from({ length: 10 }, (_, i) => lib.addDays("2026-12-22", i));
  assert.equal(lib.describeSchedule(everyDay), "Daily");
  const scattered = ["2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-15", "2027-02-12", "2027-02-27"];
  assert.equal(lib.describeSchedule(scattered), "Several days a week");
});

test("repeats collapse into one series; one-offs and pairs stay as they are", () => {
  const src = { name: "Bethel Library" };
  const ev = (date, title, time = "9:00 AM – 10:00 AM", extra = {}) => ({ id: `${title}-${date}`, title, date, time, location: "Bethel Library", description: "", category: "community", source: src, status: "new", ...extra });
  const input = [
    ev("2026-12-23", "Story Time", undefined, { description: "Stories for little ones." }),
    ev("2026-12-30", "Story Time"),
    ev("2027-01-06", "Story Time"),
    ev("2027-01-13", "Story Time", "10:00 AM – 11:00 AM"),
    ev("2027-01-22", "Coaches vs. Cancer", "6:00 PM – 9:00 PM"),
    ev("2027-02-01", "Two-Part Talk"),
    ev("2027-02-08", "Two-Part Talk"),
  ];
  const out = lib.collapseSeries(input);
  assert.equal(out.length, 4);
  const st = out.find((e) => e.recurring);
  assert.equal(st.id, "story-time-series");
  assert.equal(st.date, "2026-12-23");
  assert.equal(st.endDate, "2027-01-13", "listed until its last date");
  assert.equal(st.time, "9:00 AM – 10:00 AM", "the usual time");
  assert.equal(st.description, "Stories for little ones.");
  assert.equal(st.recurring.text, "Every Wednesday, Dec 23 – Jan 13");
  assert.equal(st.recurring.count, 4);
  assert.equal(out.filter((e) => e.title === "Two-Part Talk").length, 2);
  // Running it again with a new date joins the existing series.
  const again = lib.collapseSeries([...out, ev("2027-01-20", "Story Time")]);
  assert.equal(again.find((e) => e.recurring).recurring.count, 5);
  assert.equal(again.length, 4);
});

test("unclear entries: no made-up noon start, thin descriptions flagged, overlapping series", () => {
  const json = { data: { events: [
    { eventName: "Tyke Open Gym 0-5 Years Old", startDateTime: "2026-12-26T17:00:00", endDateTime: "2027-01-06T17:00:00", noTimes: false,
      eventDescription: "Have fun!\n\nDon't forget to register!", associations: [{ company: { companyName: "Town of Bethel" } }], address: { name: "Gould Fieldhouse", city: "Bethel" } },
  ] } };
  const [gym] = lib.parseChambermateEvents(json);
  assert.equal(gym.allDay, true, "12:00 PM to 12:00 PM over days means no real times");
  assert.equal(gym.host, "Town of Bethel");
  const site = lib.toSiteEvent(gym, { name: "Bethel", url: "u", method: "m" });
  assert.equal(site.time, "");
  assert.equal(site.host, "Town of Bethel");
  assert.ok(site.source.notes.some((n) => /says little/.test(n)));
  assert.ok(lib.thinDescription("Please see the picture for dates and times!"));
  assert.ok(!lib.thinDescription("Puddle Ducks is a FREE program meant for children 6 or under with a caregiver."));

  const src = { name: "Bethel" };
  const span = (date, endDate) => ({ id: date, title: "Tyke Open Gym", date, endDate, time: "", source: src, status: "new" });
  const [series] = lib.collapseSeries([span("2026-12-22", "2027-01-02"), span("2026-12-26", "2027-01-06"), span("2026-12-29", "2027-01-09")]);
  assert.equal(series.recurring.unclear, true);
  assert.equal(series.recurring.schedule, "Dates unclear");
  assert.equal(series.time, "");
  const { toListing } = require("./proposals");
  assert.equal(toListing(series).schedule, undefined, "shown on the site as a date range, not a schedule");
});

test("CivicPlus town calendars: the iCalendar feed for each calendar", () => {
  const html = `<a href="/Calendar.aspx?CID=14">Town Calendar</a><a href="/calendar.aspx?view=list&amp;year=2026&amp;month=12&amp;CID=14">List</a><a href="/Calendar.aspx?CID=22">Library</a>`;
  const d = lib.discover(html, "https://www.fryeburgmaine.org/");
  assert.deepEqual(d.feeds.sort(), [
    "https://www.fryeburgmaine.org/common/modules/iCalendar/iCalendar.aspx?catID=14&feed=calendar",
    "https://www.fryeburgmaine.org/common/modules/iCalendar/iCalendar.aspx?catID=22&feed=calendar",
  ]);
  assert.ok(!d.eventPages.some((u) => /calendar\.aspx/i.test(u)));
});

test("town from the location, else the source's town", () => {
  assert.equal(lib.townOf("Gould Fieldhouse, 76 Church Street, Bethel"), "Bethel");
  assert.equal(lib.townOf("Charlotte Hobbs Memorial Library, 227 Main Street Lovell, ME"), "Lovell");
  assert.equal(lib.townOf("Kezar River Forest, Center Lovell"), "Lovell");
  assert.equal(lib.townOf("284 Walkers Mills Road, Bethel"), "Bethel");
  assert.equal(lib.townOf("The Waterford Inne, 258 Chadbourne Road Waterford, ME"), "Waterford");
  assert.equal(lib.townOf("Sunday River, Newry"), "Newry");
  assert.equal(lib.townOf("", "Norway"), "Norway");
  assert.equal(lib.townOf("Town Hall"), "");
});

test("general interests from the title first", () => {
  assert.deepEqual(lib.interestsOf("Story Time at the Bethel Library"), ["Family & kids"]);
  assert.deepEqual(lib.interestsOf("LIVE MUSIC at the Barker Bar!"), ["Music & nightlife"]);
  assert.deepEqual(lib.interestsOf("Select Board Meeting"), ["Town & meetings"]);
  assert.deepEqual(lib.interestsOf("Economic Development and Strategic Planning Committee Meeting"), ["Town & meetings"]);
  assert.ok(lib.interestsOf("Backyard Maple Sugaring").includes("Outdoors & nature"));
  assert.ok(lib.interestsOf("Slow, Stretchy Morning Yoga").includes("Fitness & wellness"));
  assert.ok(lib.interestsOf("Winter Festival & Concert").includes("Holidays & festivals"));
  assert.deepEqual(lib.interestsOf("Coaches vs. Cancer", "A fundraiser game"), ["Community"]);
  assert.ok(lib.isNotice("Town Departments Closed") && lib.isNotice("Christmas Day") && lib.isNotice("Town Departments Closed- Juneteenth"));
  assert.ok(!lib.isNotice("Christmas at Camp"));
});

test("leftover HTML codes in titles are decoded", () => {
  assert.equal(lib.cleanText("Music &#038; Movement"), "Music & Movement");
  assert.equal(lib.cleanText("Kid&#8217;s Night &amp;amp; More"), "Kid’s Night & More");
  assert.equal(lib.cleanText("Caf&eacute; &#x2019;"), "Caf&eacute; ’");
});

test("markup sent as character codes is stripped; closing-time notices aren't events", () => {
  assert.equal(lib.cleanText("&lt;p&gt;Capital Roots’ Squash Hunger program […]&lt;/p&gt;\\n"), "Capital Roots’ Squash Hunger program […]");
  assert.ok(lib.isNotice("Library Closing @ 2pm"));
  assert.ok(!lib.isNotice("Closing Reception: Kristen Dill"));
});
