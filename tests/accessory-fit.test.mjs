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

// ---- SKU-bound, per-model reviews (pilot launch rules) ----
import { reviewedVariantLabel, verifiedOffers, modelReadiness, reviewedCompatibleListings, accessoryGroups, deviceModelCodes } from "../lib/preflight/accessory-fit.ts";

const review = (over = {}) => ({ skuId: "120000111", brand: "Roborock", model: "S8", query: "washable filter", origin: "compatible", variantLabel: "Filter x2", reviewedAt: "2026-12-02", evidence: "fixture", ...over });
const listing = (over = {}) => ({ id: "1005000000000001", title: "Roborock S7 S8 washable filter HEPA x2", affiliateUrl: "https://s.click.aliexpress.com/e/_x", price: "39.90", currency: "ILS", priceStatus: "current", priceFields: { skuId: "120000111" }, ...over });
const reviews = { "1005000000000001": [review()] };

test("a review is bound to the reviewed SKU: another variant of the same listing is not approved", () => {
  assert.equal(isReviewedCompatibleListing("1005000000000001", "Roborock S8 washable filter", "120000111", reviews), true);
  assert.equal(isReviewedCompatibleListing("1005000000000001", "Roborock S8 washable filter", "120000999", reviews), false);
  assert.equal(isReviewedCompatibleListing("1005000000000001", "Roborock S8 washable filter", null, reviews), false);
  assert.equal(verifiedOffers("Roborock", "S8", "washable filter", [listing({ priceFields: { skuId: "120000999" } })], reviews).length, 0, "the stored price belongs to a different variant");
});

test("approving a listing for one model never approves sibling models", () => {
  const items = [listing()];
  assert.equal(verifiedOffers("Roborock", "S8", "washable filter", items, reviews).length, 1);
  for (const model of ["S8+", "S8 Pro Ultra", "S7", "S8 MaxV Ultra"]) {
    assert.equal(verifiedOffers("Roborock", model, "washable filter", items, reviews).length, 0, model);
  }
  assert.equal(verifiedOffers("Roborock", "S8", "mop cloth", items, reviews).length, 0, "other accessory kind");
});

test("a review for a model or kind the manufacturer reference does not cover is void", () => {
  const bad = { "1005000000000001": [review({ model: "S8 MaxV Ultra" }), review({ brand: "Dreame", model: "L10s Ultra" })] };
  assert.equal(isReviewedCompatibleListing("1005000000000001", "Roborock S8 washable filter", "120000111", bad), false);
});

test("verified offers work without a part number (Roborock, Dreame) and need a current ILS price and a link", () => {
  assert.equal(findAccessories("Roborock", "S8").every(a => a.partNumber === ""), true);
  assert.equal(verifiedOffers("Roborock", "S8", "washable filter", [listing()], reviews).length, 1);
  assert.equal(verifiedOffers("Roborock", "S8", "washable filter", [listing({ priceStatus: "stale" })], reviews).length, 0);
  assert.equal(verifiedOffers("Roborock", "S8", "washable filter", [listing({ price: null })], reviews).length, 0);
  assert.equal(verifiedOffers("Roborock", "S8", "washable filter", [listing({ currency: "USD" })], reviews).length, 0);
  assert.equal(verifiedOffers("Roborock", "S8", "washable filter", [listing({ affiliateUrl: null })], reviews).length, 0);
  assert.equal(verifiedOffers("Roborock", "S8", "washable filter", [listing({ title: "Roborock S8 LDS sensor filter" })], reviews).length, 0, "sensor listing");
});

test("an unreviewed listing that names the model is never an offer", () => {
  assert.equal(verifiedOffers("Roborock", "S8", "washable filter", [listing({ id: "1005000000000002" })], reviews).length, 0);
});

test("exact model separation: S10 vs S10 Plus, S8 family, Dreame generations", () => {
  assert.equal(findAccessories("Xiaomi", "S10").length, 5);
  assert.deepEqual(findAccessories("Xiaomi", "S10 Plus"), []);
  assert.deepEqual(findAccessories("Xiaomi", "S10+"), []);
  assert.equal(findAccessories("Roborock", "S8 Pro Ultra").length, 1, "S8 Pro Ultra: washable filter only");
  assert.deepEqual(findAccessories("Roborock", "S8 MaxV Ultra"), []);
  assert.equal(findAccessories("Dreame", "L10s Ultra")[0].source, "https://www.dreametech.com/products/accessory-kit-for-dreamebot-l10s-ultra");
  assert.equal(findAccessories("Dreame", "L10s Ultra Gen 2")[0].source, "https://www.dreametech.com/products/x30-ultra-accessory-kit");
});

test("device model codes are not part numbers (B106GL is the S10 itself)", () => {
  assert.ok(deviceModelCodes.includes("B106GL"));
  assert.equal(hasPartNumber("Xiaomi S10 B106GL mop pad", "B106GL"), false);
  for (const g of accessoryGroups) assert.ok(!deviceModelCodes.includes(g.partNumber), g.accessory + " " + g.partNumber);
  assert.equal(hasPartNumber("Xiaomi S10 filter B106GL-LW", "B106GL-LW"), true, "real accessory code still matches");
});

test("launch readiness counts only verified offers per model", () => {
  const two = { "1005000000000001": [review()], "1005000000000003": [review({ skuId: "120000333" })] };
  const items = [listing(), listing({ id: "1005000000000003", priceFields: { skuId: "120000333" } })];
  const s8 = modelReadiness(items, 2, two).find(r => r.id === "Roborock:S8");
  assert.deepEqual([s8.offers, s8.ready], [2, true]);
  assert.equal(modelReadiness(items, 2, two).filter(r => r.ready).length, 1);
  assert.equal(modelReadiness([], 2, two).some(r => r.ready), false);
});

test("the committed review list is well formed and valid against the manufacturer references", () => {
  for (const [id, list] of Object.entries(reviewedCompatibleListings)) {
    assert.match(id, /^\d{10,20}$/);
    for (const r of list) {
      assert.match(r.skuId, /^\d{6,24}$/, id);
      assert.ok(r.origin === "original" || r.origin === "compatible", id);
      assert.match(r.reviewedAt, /^\d{4}-\d{2}-\d{2}$/, id);
      assert.ok(r.evidence.trim().length >= 10, id + " needs evidence");
      assert.ok(r.variantLabel.trim().length >= 2, id + " needs the variant name shown to shoppers");
      assert.ok(findAccessories(r.brand, r.model).some(a => a.query === r.query), id + " " + r.model + " " + r.query);
    }
  }
});

test("the variant name is shown only for the reviewed SKU", () => {
  assert.equal(reviewedVariantLabel("1005000000000001", "120000111", reviews), "Filter x2");
  assert.equal(reviewedVariantLabel("1005000000000001", "120000999", reviews), null);
  assert.equal(reviewedVariantLabel("1005000000000009", "120000111", reviews), null);
});
