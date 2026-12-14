import test from "node:test";
import assert from "node:assert/strict";
import { validateRecord, hostAllowed, canUpgrade } from "../lib/fit/verification-record.ts";

const ok = { manufacturer: "dreame", model: "dreame/x40-ultra", variant: null, kind: "dust_bag",
  partNumber: "20010100000840", sourceUrl: "https://www.dreametech.com/products/x", sourceName: "Dreame official store",
  checkedAt: "2026-12-06", evidence: "Compatible: X40 Ultra, L40 Ultra", limitations: null, level: "verified" };

test("valid verified record passes", () => { assert.deepEqual(validateRecord(ok, "2026-12-14"), []); assert.ok(canUpgrade(ok)); });
test("verified needs part number, official host, quote, date", () => {
  for (const [patch, code] of [[{ partNumber: null }, "part_number_required"], [{ sourceUrl: "https://aliexpress.com/item/1" }, "official_source_required"],
    [{ sourceUrl: "http://www.dreametech.com/x" }, "official_source_required"], [{ evidence: "" }, "evidence_quote_required"], [{ checkedAt: null }, "checked_at_required"]]) {
    assert.ok(validateRecord({ ...ok, ...patch }, "2026-12-14").includes(code), code);
  }
});
test("look-alike hosts are rejected", () => {
  assert.equal(hostAllowed("dreame", "https://dreametech.com.evil.example/x"), false);
  assert.equal(hostAllowed("dreame", "https://evildreametech.com/x"), false);
  assert.equal(hostAllowed("dreame", "https://www.dreametech.com/x"), true);
});
test("a possible (seller claim) record is never upgradable", () => {
  const p = { ...ok, level: "possible", partNumber: null, sourceUrl: null, evidence: null, limitations: "seller title only" };
  assert.deepEqual(validateRecord(p, "2026-12-14"), []);
  assert.equal(canUpgrade(p), false);
  assert.ok(validateRecord({ ...p, limitations: null }, "2026-12-14").includes("limitations_required_for_possible"));
});
test("future check date is invalid", () => assert.ok(validateRecord({ ...ok, checkedAt: "2027-01-01" }, "2026-12-14").includes("checked_at_invalid")));
