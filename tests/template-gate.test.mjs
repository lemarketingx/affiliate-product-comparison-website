import test from "node:test";
import assert from "node:assert/strict";
import { PRODUCT_TYPES } from "../lib/preflight/product-types.ts";
import { EXTRA_TYPES } from "../lib/preflight/product-types-extra.ts";
import { MORE_TYPES } from "../lib/preflight/product-types-more.ts";
import { templateGate } from "../lib/tachles/template-gate.ts";
import { visibility } from "../lib/preflight/approvals.ts";

const TEN = ["garden-irrigation", "gaming-setup", "home-workstation", "printers", "moving-home", "hand-tools", "pets", "home-maintenance", "car-accessories", "robot-vacuum"];

test("the ten requested templates exist exactly once", () => {
  const ids = [...EXTRA_TYPES, ...MORE_TYPES].map((t) => t.id);
  assert.deepEqual([...ids].sort(), [...TEN].sort());
  assert.equal(new Set(PRODUCT_TYPES.map((t) => t.id)).size, PRODUCT_TYPES.length, "unique ids");
  assert.equal(new Set(PRODUCT_TYPES.map((t) => t.code)).size, PRODUCT_TYPES.length, "unique codes");
});
test("every template passes the readiness gate (no guessed quantity, safety note where needed)", () => {
  for (const t of [...EXTRA_TYPES, ...MORE_TYPES]) assert.deepEqual(templateGate(t), [], t.id);
});
test("a template without measurements or a safety note fails the gate", () => {
  const base = MORE_TYPES.find((t) => t.id === "hand-tools");
  assert.ok(templateGate({ ...base, measure: [] }).some((x) => x.includes("quantities would be guessed")));
  assert.ok(templateGate({ ...base, professional: undefined }).some((x) => x.includes("professional")));
  assert.ok(templateGate({ ...base, rules: [...base.rules, { text: "חיסכון של 30% בחשבון", general: true }] }).some((x) => x.includes("number")));
  assert.ok(templateGate({ ...base, rules: [...base.rules, { text: "טענה בלי מקור" }] }).some((x) => x.includes("unsourced")));
});
test("only gate-passing, owner-approved templates are public in production", () => {
  for (const t of [...EXTRA_TYPES, ...MORE_TYPES]) {
    const v = visibility("type:" + t.id, { NODE_ENV: "production" });
    if (v.visible) assert.deepEqual(templateGate(t), [], t.id + " is public but fails the gate");
  }
});
