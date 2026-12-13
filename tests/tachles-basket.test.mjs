import test from "node:test";
import assert from "node:assert/strict";
import { computeBasket, usablePrice, suggestTrim, activeOffer, encodeState, decodeState, applyState } from "../lib/tachles/basket.ts";
import { templateReadiness } from "../lib/tachles/readiness.ts";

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

const V = (spec, compat, availability = "unknown") => ({ spec, compat, availability });

test("readiness: four levels; a fresh price alone is never 'verified'", () => {
  const priced = (id, v) => line(id, "required", [offer(id, 10, v ? { verification: v } : {})]);
  const none = templateReadiness("t", [line("a", "required", []), line("b", "required", [])], NOW);
  assert.equal(none.level, "PLANNING_READY");
  const freshOnly = templateReadiness("t", [priced("a"), priced("b")], NOW);
  assert.equal(freshOnly.level, "PARTIALLY_SHOPPABLE"); // priced, but nothing proves fit
  assert.equal(freshOnly.verified, 0);
  assert.ok(freshOnly.reasons.some((r) => r.includes("אינו הוכחה")));
  const sellerSaid = templateReadiness("t", [priced("a", V("seller_stated", "seller_stated")), priced("b", V("verified", "verified"))], NOW);
  assert.equal(sellerSaid.level, "PARTIALLY_SHOPPABLE");
  const full = templateReadiness("t", [priced("a", V("verified", "verified")), priced("b", V("verified", "verified")), line("o", "optional", [])], NOW);
  assert.equal(full.level, "FULLY_SHOPPABLE");
  assert.equal(full.availabilityUnknown, true); // stock is never assumed
});

test("readiness: stale price breaks FULLY; unapproved or empty template is NOT_READY", () => {
  const stale = line("a", "required", [offer("a", 10, { observedAt: hoursAgo(50), verification: V("verified", "verified") })]);
  assert.equal(templateReadiness("t", [stale, line("b", "required", [offer("b", 5, { verification: V("verified", "verified") })])], NOW).level, "PARTIALLY_SHOPPABLE");
  assert.equal(templateReadiness("t", [stale], NOW, false).level, "NOT_READY");
  assert.equal(templateReadiness("t", [], NOW).level, "NOT_READY");
  assert.equal(templateReadiness("t", [line("o", "optional", [])], NOW).level, "NOT_READY");
});

test("readiness: wrong-currency price is not an offer at all", () => {
  const usd = line("a", "required", [offer("a", 10, { currency: "USD", verification: V("verified", "verified") })]);
  const r = templateReadiness("t", [usd], NOW);
  assert.equal(r.level, "PLANNING_READY");
  assert.equal(r.lines[0].state, "no_offer");
});
