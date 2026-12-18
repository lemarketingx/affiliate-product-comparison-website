import test from "node:test";
import assert from "node:assert/strict";
import { decisionsFromRecords, rowToRecord, recordToArgs } from "../lib/fit/verification-store.ts";
import { parseRecordInput } from "../lib/fit/verification-input.ts";
import { FIT_MODELS, modelKey } from "../lib/fit/reference.ts";

const HOSTS = { dreame: "dreametech.com", roborock: "roborock.com", dyson: "dyson.com", xiaomi: "mi.com" };
const m = FIT_MODELS.find((x) => HOSTS[modelKey(x).split("/")[0]]); assert.ok(m, "a model of a manufacturer with an official host"); const key = modelKey(m); const brand = key.split("/")[0];
const row = (x = {}) => ({ id: 1, model: key, variant: null, kind: "filter", part_number: "RAA1-AB12", source_url: "https://" + HOSTS[brand] + "/p",
  source_name: "official", checked_at: "2026-12-01", evidence: "official quote", limitations: null, level: "verified", listing_id: "1005001234567",
  listing_identity: "oem_sku_in_listing", listing_evidence: "title has RAA1-AB12", ...x });

test("a verified listing record becomes an approval; unverified, part-only or invalid ones do not", () => {
  const ok = decisionsFromRecords([row()], []);
  assert.equal(ok.length, 1); assert.equal(ok[0].decision, "approve"); assert.equal(ok[0].product_id, "1005001234567"); assert.deepEqual(ok[0].kinds, ["filter"]);
  assert.equal(decisionsFromRecords([row({ source_url: "https://evil.example/p" })], []).length, 0);
  assert.equal(decisionsFromRecords([row({ level: "possible", limitations: "seller claim" })], []).length, 0);
  assert.equal(decisionsFromRecords([row({ listing_id: null, listing_identity: "none", listing_evidence: null })], []).length, 0);
  assert.equal(decisionsFromRecords([row({ listing_evidence: "no part number here" })], []).length, 0);
});
test("an existing admin decision (including a rejection) is never overridden by a record", () => {
  const ex = [{ product_id: "1005001234567", model: key, decision: "reject" }];
  assert.equal(decisionsFromRecords([row()], ex).length, 0);
});
test("input parser refuses unknown model/kind/level and verified without evidence; strips markup", () => {
  assert.equal(parseRecordInput({ model: "nope/x", kind: "filter", level: "possible" }).ok, false);
  assert.equal(parseRecordInput({ model: key, kind: "bogus", level: "possible" }).ok, false);
  assert.equal(parseRecordInput({ model: key, kind: "filter", level: "weird" }).ok, false);
  assert.equal(parseRecordInput({ model: key, kind: "filter", level: "verified" }).ok, false);
  const p = parseRecordInput({ model: key, kind: "filter", level: "possible", limitations: "<b>seller</b> says" });
  assert.equal(p.ok, true); assert.ok(!/[<>]/.test(p.record.limitations));
});
test("row <-> record <-> args round trip keeps provenance", () => {
  const rec = rowToRecord(row());
  const a = recordToArgs(rec, 7);
  assert.equal(a.id, "7"); assert.equal(a.part_number, "RAA1-AB12"); assert.equal(a.listing_identity, "oem_sku_in_listing");
});
