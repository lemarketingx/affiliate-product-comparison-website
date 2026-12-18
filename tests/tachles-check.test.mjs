import test from "node:test";
import assert from "node:assert/strict";
import { judgePrice, productIdFromLink } from "../lib/tachles/check.ts";

const mk = (prices, days) => ({
  points: prices.map((p, i) => ({ at: new Date(Date.UTC(2026, 10, 1) + (days * 86400000 * i) / (prices.length - 1)).toISOString(), price: p })),
  currency: "ILS", first: new Date(Date.UTC(2026, 10, 1)).toISOString(), last: new Date(Date.UTC(2026, 10, 1) + days * 86400000).toISOString(),
  min: Math.min(...prices), max: Math.max(...prices), checks: prices.length,
});

test("too few checks => insufficient data, never a verdict", () => {
  assert.equal(judgePrice(mk([100, 100, 100], 20), 100).verdict, "insufficient_data");
  assert.equal(judgePrice(null, 100).verdict, "insufficient_data");
});
test("short span => insufficient", () => assert.equal(judgePrice(mk([100, 99, 98, 99, 100, 99], 3), 99).verdict, "insufficient_data"));
test("no/stale current price => no_current_price", () => {
  assert.equal(judgePrice(mk([1, 2, 3, 4, 5], 20), null).verdict, "no_current_price");
  assert.equal(judgePrice(mk([1, 2, 3, 4, 5], 20), 0).verdict, "no_current_price");
});
test("verdict buckets", () => {
  const h = mk([100, 110, 120, 110, 100, 130], 30);
  assert.equal(judgePrice(h, 100).verdict, "at_low");
  assert.equal(judgePrice(h, 105).verdict, "near_low");
  assert.equal(judgePrice(h, 111).verdict, "typical");
  assert.equal(judgePrice(h, 140).verdict, "above_typical");
});
test("link parsing accepts only aliexpress product links", () => {
  assert.equal(productIdFromLink("https://he.aliexpress.com/item/1005006123456789.html?spm=x"), "1005006123456789");
  assert.equal(productIdFromLink("https://www.aliexpress.com/item/1005006123456789.html"), "1005006123456789");
  assert.equal(productIdFromLink("https://evil.example/item/1005006123456789.html"), null);
  assert.equal(productIdFromLink("https://aliexpress.com.evil.example/item/1005006123456789.html"), null);
  assert.equal(productIdFromLink("javascript:alert(1)"), null);
  assert.equal(productIdFromLink("not a url"), null);
});
