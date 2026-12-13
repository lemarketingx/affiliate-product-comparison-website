import test from "node:test";
import assert from "node:assert/strict";
import { comparisonType, listingBarcode, sameRetailUnit } from "../lib/dealpilot/product-offers.ts";

test("automatic matches require an explicitly labelled valid, unambiguous barcode", () => {
  assert.equal(listingBarcode("אוזניות Sony MDR-3RS 5901234123457"), null);
  assert.equal(listingBarcode("אוזניות Sony EAN: 5901234123458"), null);
  assert.equal(listingBarcode("אוזניות Sony EAN-13: 5901234123457"), "5901234123457");
  assert.equal(listingBarcode("GTIN: 05901234123457"), "05901234123457");
  assert.equal(listingBarcode("EAN: 5901234123457 או ברקוד: 4006381333931"), null);
  assert.equal(listingBarcode("GTIN: 00000000000000"), null);
  assert.equal(listingBarcode("אוזניות Sony", "MK-5901234123457"), null);
});
test("a matching barcode is not enough when a listing says it is a bundle or used", () => {
  const a = { title: "אוזניות", code: "5901234123457" };
  const b = { title: "Headphones", code: "05901234123457" };
  assert.equal(sameRetailUnit(a, b), true);
  assert.equal(sameRetailUnit(a, { ...b, title: "Headphones 2 pack" }), false);
  assert.equal(sameRetailUnit(a, { ...b, title: "אוזניות מחודשות" }), false);
  assert.equal(sameRetailUnit(a, { ...b, code: null }), false);
  assert.equal(comparisonType("אוזניות Sony עם כבל"), "אוזניות");
});
