import test from "node:test";
import assert from "node:assert/strict";
import { findAccessories, fitDevices, hasPartNumber, matchesAccessoryKind, isReviewedCompatibleListing } from "../lib/preflight/accessory-fit.ts";
test("exact models return sourced accessory references", () => {
  const [result] = findAccessories("roborock", " s8 ");
  assert.equal(result.accessory, "פילטר רחיץ");
  assert.equal(result.listingVerified, false);
  assert.match(result.source, /^https:\/\//);
});
test("similar names never imply compatibility", () => {
  assert.deepEqual(findAccessories("Roborock", "S8 MaxV Ultra"), []);
  assert.deepEqual(findAccessories("Dreame", "L10s Ultra Gen 3"), []);
  assert.deepEqual(findAccessories("Xiaomi", "X20+"), []);
  assert.deepEqual(findAccessories("Other", "S8"), []);
});

test("Xiaomi S10 has five references and unique device choices", () => { assert.equal(findAccessories("Xiaomi","S10").length,5); assert.equal(fitDevices().length,22); });
test("part number boundaries reject suffixes and prefixes",()=>{assert.equal(hasPartNumber("filter B106GL-LW original","B106GL-LW"),true);assert.equal(hasPartNumber("B106GL-LW","B106GL"),false);assert.equal(hasPartNumber("B106GL-LW2","B106GL-LW"),false);});

test("maintenance type excludes unrelated sensors and model-only matches",()=>{assert.equal(matchesAccessoryKind("Xiaomi S10 B106GL LDS חיישן מרחק","mop pad"),false);assert.equal(matchesAccessoryKind("Xiaomi S10 מטלית שטיפה","mop pad"),true);assert.equal(matchesAccessoryKind("Xiaomi S10 מברשת ראשית","side brush"),false);assert.equal(isReviewedCompatibleListing("1005006153924382","Roborock filter"),false);});
