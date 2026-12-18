import test from "node:test";
import assert from "node:assert/strict";
import { packQuantity, unitPrice, partNumberLookup, similarVariants } from "../lib/fit/extras.ts";
import { findModel, MANUFACTURER_RELATIONS } from "../lib/fit/reference.ts";

test("pack quantity only from explicit words; single or absurd quantities are ignored", () => {
  assert.equal(packQuantity("HEPA filter for Roborock S8 6pcs"), 6);
  assert.equal(packQuantity("סט של 4 מטליות לשואב"), 4);
  assert.equal(packQuantity("Side brush x3 Roborock"), 3);
  assert.equal(packQuantity("Main brush 1 pcs"), null);
  assert.equal(packQuantity("Roborock S8 filter"), null);
  assert.equal(packQuantity("Filter 500 pcs bulk"), null);
  assert.equal(packQuantity("Roborock S8 Pro Ultra filter"), null); // model number is not a quantity
});
test("unit price needs a price and a stated quantity", () => {
  assert.deepEqual(unitPrice(60, "filter 6pcs"), { qty: 6, perUnit: 10 });
  assert.equal(unitPrice(null, "filter 6pcs"), null);
  assert.equal(unitPrice(60, "filter"), null);
  assert.equal(unitPrice(0, "filter 6pcs"), null);
});
test("part numbers: exact only, short or unknown values find nothing", () => {
  assert.deepEqual(partNumberLookup("abc"), []);
  assert.deepEqual(partNumberLookup("ZZZZZZ-NOT-REAL"), []);
  const withPn = MANUFACTURER_RELATIONS.find((r) => r.partNumbers.length);
  if (withPn) assert.ok(partNumberLookup(withPn.partNumbers[0].toLowerCase()).length >= 1);
});
test("variants of the same family are listed, other brands never", () => {
  const m = findModel("roborock", "s8");
  const v = similarVariants(m).map((x) => x.slug);
  assert.ok(v.includes("s8-plus") && v.includes("s8-pro-ultra") && !v.includes("s8"));
  assert.ok(similarVariants(m).every((x) => x.brand === "roborock"));
});
