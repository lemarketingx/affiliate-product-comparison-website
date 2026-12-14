import test from "node:test";
import assert from "node:assert/strict";
import { matchKspOffers, kspToOffer, KSP_LINE_RULES } from "../lib/tachles/ksp-lines.ts";
import { usablePrice } from "../lib/tachles/basket.ts";
import { PRODUCT_TYPES } from "../lib/preflight/product-types.ts";

const o = (name, extra = {}) => ({ provider: "ksp", external_id: "123456", sku: null, name, brand: null, model: null, category: null, price: 99, list_price: null,
  currency: "ILS", affiliate_url: "https://ksp.co.il/appkey/22461/item/123456", image_url: null, description: null, observed_at: "2026-12-02T14:31:06Z", verified_at: null, ...extra });

test("every rule key is a real plan component", () => {
  for (const key of Object.keys(KSP_LINE_RULES)) {
    const [t, i] = key.split(":");
    const type = PRODUCT_TYPES.find((x) => x.id === t);
    assert.ok(type, "type " + t);
    assert.ok(type.manifest.some((m) => m.id === i), key);
  }
});
test("name must name the component; lookalikes are not matched", () => {
  assert.equal(matchKspOffers("wireless-camera", "sd", [o("כרטיס זיכרון SanDisk microSD 128GB")]).length, 1);
  assert.equal(matchKspOffers("wireless-camera", "sd", [o("מצלמה עם כרטיס זיכרון")]).length, 0);
  assert.equal(matchKspOffers("hand-tools", "level", [o("מארז פלסטיק לכלים")]).length, 0);
  assert.equal(matchKspOffers("hand-tools", "level", [o("פלס לייזר 3 קווים")]).length, 1);
  assert.equal(matchKspOffers("printers", "printer", [o("מחסנית דיו למדפסת HP")]).length, 0);
  assert.equal(matchKspOffers("security-recorder", "ups", [o("UPS 1000VA APC")]).length, 1);
  assert.equal(matchKspOffers("gaming-setup", "mouse", [o("עכבר Logitech אלחוטי")]).length, 0);
});
test("real KSP names seen in production: SD with adapter matches; toner of Xerox yes, face toner no; irrigation controller yes, spray gun no", () => {
  assert.equal(matchKspOffers("wireless-camera", "sd", [o("כרטיס זיכרון עם מתאם PNY Elite Micro SDXC 64GB Class-10")]).length, 1);
  assert.equal(matchKspOffers("printers", "supplies", [o("טונר שחור מקורי למדפסות Xerox C230 / C235")]).length, 1);
  assert.equal(matchKspOffers("printers", "supplies", [o("טונר מי פנים מרעננים לעור פנים Nivea")]).length, 0);
  assert.equal(matchKspOffers("garden-irrigation", "timer", [o("בקר השקיה דיגיטלי חד קווי ביתי 3 איזורים Aqua Flow")]).length, 1);
  assert.equal(matchKspOffers("garden-irrigation", "timer", [o("אקדח השקיה מצב זרימה יחיד")]).length, 0);
  assert.equal(matchKspOffers("home-workstation", "stand", [o("כיסוי מעמד Premium 360 Leather ל- Apple iPad")]).length, 0);
});
test("component without a rule gets nothing (no similarity matching)", () => assert.deepEqual(matchKspOffers("smart-home", "hub", [o("Zigbee hub")]), []));
test("KSP offer keeps its real update time, is never verified and is not hidden by age", () => {
  const k = kspToOffer(o("כרטיס זיכרון microSD"));
  assert.equal(k.observedAt, "2026-12-02T14:31:06Z");
  assert.equal(k.verification.spec, "seller_stated"); assert.equal(k.verification.compat, "unknown"); assert.equal(k.verification.availability, "unknown");
  assert.equal(usablePrice(k, Date.parse("2026-12-30T00:00:00Z")), 99);
  assert.equal(usablePrice({ ...k, noExpiry: false }, Date.parse("2026-12-30T00:00:00Z")), null);
  assert.equal(usablePrice({ ...k, observedAt: null }, Date.now()), null);
  assert.equal(usablePrice(kspToOffer(o("x", { price: 0 })), Date.now()), null);
});
