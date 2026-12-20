import test from "node:test";
import assert from "node:assert/strict";
import { projectLines, offersFor, toOffer } from "../lib/tachles/project.ts";
import { PRODUCT_TYPES } from "../lib/preflight/product-types.ts";
import { computeBasket } from "../lib/tachles/basket.ts";
import { templateReadiness } from "../lib/tachles/readiness.ts";

const NOW = Date.parse("2026-12-13T12:00:00Z");
const L = (id, title, over = {}) => ({ id, title, price: "50", currency: "ILS", affiliateUrl: "https://s.click.aliexpress.com/e/x", priceObservedAt: "2026-12-13T10:00:00Z", priceStatus: "current", ...over });
const type = PRODUCT_TYPES.find((t) => t.id === "security-recorder");

test("accessory matching is by named component and excludes look-alikes", () => {
  const listings = [
    L("1", "SanDisk Ultra 128GB microSD card"),
    L("2", "4MP security camera with micro SD slot"),         // a camera, not a card
    L("3", "USB microSD card reader adapter"),                  // a reader
    L("4", "8 port PoE switch gigabit"),
    L("5", "Cat6 ethernet cable 20m", { affiliateUrl: null }),  // no affiliate link: never offered
  ];
  assert.deepEqual(offersFor("sd", listings).map((o) => o.id), ["1"]);
  assert.deepEqual(offersFor("poe-or-psu", listings).map((o) => o.id), ["4"]);
  assert.deepEqual(offersFor("cables", listings), []);
  assert.deepEqual(offersFor("screen", listings), []); // no matcher: no offer is invented
});

test("offers carry seller-stated spec only; compat and availability stay unknown", () => {
  const o = toOffer(L("1", "x"));
  assert.deepEqual(o.verification, { spec: "seller_stated", compat: "unknown", availability: "unknown" });
});

test("a stale or unobserved price never reaches the offer", () => {
  assert.equal(toOffer(L("1", "x", { priceStatus: "stale" })).observedAt, null);
  assert.equal(toOffer(L("1", "x", { priceObservedAt: null })).observedAt, null);
  assert.equal(toOffer(L("1", "x", { price: null })).price, null);
});

test("project lines: a main product line first; in-box items carry no offers; readiness is honest", () => {
  const listings = [L("9", "8CH PoE NVR kit 4 camera 4K"), L("2", "SanDisk 128GB microSD card")];
  const lines = projectLines(type, {}, listings, PRODUCT_TYPES);
  assert.equal(lines[0].id, "main");
  assert.equal(lines[0].status, "required");
  assert.deepEqual(lines[0].offers.map((o) => o.id), ["9"]); // main matching is the existing missionChoices rule
  assert.ok(lines.filter((l) => l.status === "in_box").every((l) => l.offers.length === 0));
  const r = templateReadiness(type.id, lines, NOW);
  assert.notEqual(r.level, "FULLY_SHOPPABLE"); // nothing here is verified for fit
  const none = templateReadiness(type.id, projectLines(type, {}, [], PRODUCT_TYPES), NOW);
  assert.equal(none.level, "PLANNING_READY");
  const b = computeBasket(projectLines(type, {}, [], PRODUCT_TYPES), { nowMs: NOW, budget: 1000 });
  assert.equal(b.knownTotal, 0);
  assert.equal(b.incomplete, true); // required lines without prices: total is "incomplete", not zero-cost
});
