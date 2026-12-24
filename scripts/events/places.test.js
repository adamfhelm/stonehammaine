const test = require("node:test");
const assert = require("node:assert");
const places = require("./places");

test("distance is 0 inside Stoneham and grows outside it", () => {
  assert.strictEqual(places.distanceMiles(44.2629, -70.8347), 0); // Keewaydin Lake
  const bethel = places.distanceMiles(44.4059, -70.7901);
  assert.ok(bethel > 5 && bethel < 12, `Bethel ${bethel}`);
  const waterfordNY = places.distanceMiles(42.7925, -73.6818);
  assert.ok(waterfordNY > places.MAX_MILES);
});

test("street addresses and states are read from a location", () => {
  assert.strictEqual(places.streetOf("Charlotte Hobbs Memorial Library, 227 Main Street Lovell, ME"), "227 Main Street Lovell");
  assert.strictEqual(places.streetOf("- 16 Lovewell Pond Road Fryeburg ME 04037"), "16 Lovewell Pond Road Fryeburg");
  assert.strictEqual(places.streetOf("Norway Memorial Library"), "");
  assert.strictEqual(places.stateOf("Waterford Public Library, 117 3rd St, Waterford, NY, 12188, United States"), "New York");
  assert.strictEqual(places.stateOf("NY"), "New York");
  assert.strictEqual(places.stateOf("15 South Ridge Road, Newry"), "Maine");
});

test("searches go from the address to the town", () => {
  const q = places.queries({ location: "786 Intervale Rd, Bethel", town: "Bethel" });
  assert.deepStrictEqual(q.map((x) => x.precision), ["address", "town"]);
  assert.strictEqual(q[0].q, "786 Intervale Rd, Bethel, Maine");
  const sample = places.queries({ location: "Community Center", placeholder: true });
  assert.deepStrictEqual(sample, [{ q: "Stoneham, Maine", precision: "town" }]);
});

test("withDistance and tooFar use saved places", () => {
  const e = { location: "x", town: "Bethel" };
  const saved = { [places.placeKey(e)]: { lat: 42.7925, lng: -73.6818 } };
  const out = places.withDistance(e, saved);
  assert.ok(out.distanceMi > 100);
  assert.ok(places.tooFar(out));
  assert.deepStrictEqual(places.withDistance({ location: "unknown" }, saved), { location: "unknown" });
});
