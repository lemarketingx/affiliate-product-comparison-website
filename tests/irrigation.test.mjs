import test from "node:test";
import assert from "node:assert/strict";
import { flowFromBucket, irrigationPlan } from "../lib/tachles/irrigation.ts";

test("bucket test converts to litres per hour", () => {
  assert.equal(flowFromBucket(10, 60), 600);
  assert.equal(flowFromBucket(0, 60), null);
  assert.equal(flowFromBucket(10, 0), null);
});
test("zones are the ceiling of demand over measured flow, never a guess", () => {
  const r = irrigationPlan({ availableLph: 600, emitters: [{ count: 100, lph: 4 }, { count: 50, lph: 2 }], rowLengthsM: [10, 12.5] });
  assert.equal(r.demandLph, 500); assert.equal(r.emitterCount, 150); assert.equal(r.dripLineM, 22.5); assert.equal(r.minZones, 1);
  assert.equal(irrigationPlan({ availableLph: 300, emitters: [{ count: 100, lph: 4 }], rowLengthsM: [] }).minZones, 2);
});
test("without a measurement there is no zone count and the page asks for one", () => {
  const r = irrigationPlan({ availableLph: null, emitters: [{ count: 10, lph: 2 }], rowLengthsM: [] });
  assert.equal(r.minZones, null);
  assert.ok(r.notes.some((n) => n.includes("מבחן הדלי")));
});
test("invalid input is ignored, not turned into numbers", () => {
  const r = irrigationPlan({ availableLph: 600, emitters: [{ count: -3, lph: 4 }, { count: 5, lph: NaN }], rowLengthsM: [-1, NaN] });
  assert.equal(r.demandLph, 0); assert.equal(r.minZones, null); assert.equal(r.dripLineM, 0);
});
