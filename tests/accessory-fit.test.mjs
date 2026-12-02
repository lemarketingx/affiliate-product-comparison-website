import test from "node:test";
import assert from "node:assert/strict";
import { findAccessories } from "../lib/preflight/accessory-fit.ts";
test("exact models return sourced accessory references", () => {
  const [result] = findAccessories("roborock", " s8 ");
  assert.equal(result.accessory, "פילטר רחיץ");
  assert.equal(result.listingVerified, false);
  assert.match(result.source, /^https:\/\//);
});
test("similar names never imply compatibility", () => {
  assert.deepEqual(findAccessories("Roborock", "S8 MaxV Ultra"), []);
  assert.deepEqual(findAccessories("Dreame", "L10s Ultra Gen 2"), []);
  assert.deepEqual(findAccessories("Xiaomi", "X20+"), []);
  assert.deepEqual(findAccessories("Other", "S8"), []);
});
