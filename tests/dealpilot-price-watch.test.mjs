import test from "node:test";
import assert from "node:assert/strict";
import { parseWatches, priceCents, watchState, watchFeedPath } from "../lib/dealpilot/price-watch.ts";

const example = { id: "1005000000888", variant: "1234567890abcdef12345678", target: 4890, title: "מוצר לדוגמה" };
const observed = { id: example.id, variant: example.variant, cents: 4890, observedAt: "2026-11-30T09:00:00Z" };

test("price targets use integer agorot and reject unsupported values", () => {
  assert.equal(priceCents("48.90"), 4890);
  assert.equal(priceCents("0.1"), 10);
  for (const bad of ["0", "-1", "NaN", "1e4", "5.019", "9,999", "1000001", null]) assert.equal(priceCents(bad), null);
});

test("a matching observation must be for the saved listing and variant", () => {
  assert.equal(watchState(example, observed), "reached");
  assert.equal(watchState(example, { ...observed, cents: 4891 }), "waiting");
  assert.equal(watchState(example, { ...observed, variant: "other", cents: 500 }), "variant_changed");
  assert.equal(watchState(example, { ...observed, id: "1005000000889" }), "unavailable");
  assert.equal(watchState(example, undefined), "unavailable");
});

test("watchlist ignores unsafe stored rows and feed URL excludes titles", () => {
  assert.deepEqual(parseWatches(JSON.stringify([example, { ...example, id: "/redirect" }, { ...example, variant: "?" }])), [example]);
  assert.equal(watchFeedPath(example), "/api/price-watch/feed?product=1005000000888&variant=1234567890abcdef12345678&target=48.90");
});
