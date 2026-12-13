import test from "node:test";
import assert from "node:assert/strict";
import { computeBasket, usablePrice, suggestTrim, activeOffer, encodeState, decodeState, applyState } from "../lib/tachles/basket.ts";
import { templateReadiness, ACTIVE_COVERAGE } from "../lib/tachles/readiness.ts";

const NOW = Date.parse("2026-12-13T12:00:00Z");
const hoursAgo = (h) => new Date(NOW - h * 3_600_000).toISOString();
const offer = (id, price, over = {}) => ({ id, provider: "aliexpress", title: id, price, currency: "ILS", observedAt: hoursAgo(2), ...over });
const line = (id, status, offers, qty = 1, over = {}) => ({ id, label: id, status, qty, offers, ...over });

test("price policy: ILS only, fresh only, positive only", () => {
  assert.equal(usablePrice(offer("a", 100), NOW), 100);
  assert.equal(usablePrice(offer("a", 100, { currency: "USD" }), NOW), null);
  assert.equal(usablePrice(offer("a", 100, { observedAt: hoursAgo(31) }), NOW), null);
  assert.equal(usablePrice(offer("a", 100, { observedAt: hoursAgo(29) }), NOW), 100);
  assert.equal(usablePrice(offer("a", 0), NOW), null);
  assert.equal(usablePrice(offer("a", null), NOW), null);
  assert.equal(usablePrice(offer("a", 100, { observedAt: null }), NOW), null);
  assert.equal(usablePrice(offer("a", 100, { observedAt: hoursAgo(-5) }), NOW), null); // future timestamp
});

test("total counts only what the visitor still needs and flags incompleteness", () => {
  const lines = [
    line("cam", "required", [offer("c1", 200)], 2),
    line("disk", "required", []),                       // no offer: unknown, not zero
    line("box", "in_box", [offer("b", 50)]),            // included in the box
    line("ups", "optional", [offer("u", 90)], 1, { have: true }),
    line("hdmi", "optional", [offer("h", 30)], 1, { removed: true }),
  ];
  const r = computeBasket(lines, { nowMs: NOW, budget: 300 });
  assert.equal(r.knownTotal, 400);
  assert.deepEqual(r.unknownLines, ["disk"]);
  assert.equal(r.incomplete, true);
  assert.equal(r.overBudget, 100);
  assert.deepEqual(r.excluded.sort(), ["box", "hdmi", "ups"]);
});

test("cheapest usable offer by default; visitor's choice wins; stale offers ignored", () => {
  const l = line("x", "required", [offer("hi", 300), offer("lo", 100), offer("old", 10, { observedAt: hoursAgo(40) })]);
  assert.equal(activeOffer(l, NOW).offer.id, "lo");
  assert.equal(activeOffer({ ...l, chosen: "hi" }, NOW).offer.id, "hi");
  assert.equal(activeOffer({ ...l, chosen: "old" }, NOW).offer.id, "lo");
});

test("trim: drops optional then recommended, never required", () => {
  const lines = [
    line("r", "required", [offer("r", 500)]),
    line("rec", "recommended", [offer("rec", 200)]),
    line("opt", "optional", [offer("opt", 150)]),
  ];
  const a = suggestTrim(lines, 700, NOW);
  assert.deepEqual(a.removeIds, ["opt"]); assert.equal(a.fits, true);
  const b = suggestTrim(lines, 600, NOW);
  assert.deepEqual(b.removeIds, ["opt", "rec"]); assert.equal(b.fits, true);
  const c = suggestTrim(lines, 100, NOW);
  assert.equal(c.fits, false); assert.equal(c.removeIds.includes("r"), false); assert.equal(c.knownTotal, 500);
  assert.equal(suggestTrim(lines, 9999, NOW).removeIds.length, 0);
});

test("share state round-trips and rejects hostile input", () => {
  const s = { budget: 2000, qty: { cams: 4, ups: 0 }, removed: ["screen"], have: ["cables"], chosen: { nvr: "ae123" } };
  assert.deepEqual(decodeState(encodeState(s)), s);
  const hostile = decodeState("b:-5;q:__proto__.9,cams.999,ok.3;r:<script>,fine;c:a.b.c");
  assert.equal(hostile.budget, null);
  assert.deepEqual(hostile.qty, { ok: 3 });
  assert.deepEqual(hostile.removed, ["fine"]);
  assert.equal(Object.getPrototypeOf(hostile.qty), Object.prototype);
  assert.deepEqual(decodeState(null), { budget: null, qty: {}, removed: [], have: [], chosen: {} });
  const lines = applyState([line("cams", "required", [], 1)], s);
  assert.equal(lines[0].qty, 4);
});

test("readiness gate: a template is active only with enough verified priced required lines", () => {
  const ready = [line("a", "required", [offer("a", 10)]), line("b", "required", [offer("b", 10)]), line("c", "required", [offer("c", 10, { observedAt: hoursAgo(50) })]), line("o", "optional", [])];
  const r = templateReadiness("t", ready, NOW);
  assert.equal(r.covered, 2); assert.equal(r.required, 3); assert.ok(r.coverage >= ACTIVE_COVERAGE); assert.equal(r.active, true);
  assert.deepEqual(r.missing, ["c"]);
  const thin = templateReadiness("t", [line("a", "required", [offer("a", 10)]), line("b", "required", []), line("c", "required", [])], NOW);
  assert.equal(thin.active, false);
  assert.equal(templateReadiness("t", [], NOW).active, false);
  assert.equal(templateReadiness("t", [line("a", "required", [offer("a", 10)])], NOW).active, false); // one line is not a solution
});
