import test from "node:test";
import assert from "node:assert/strict";
import { providerFreshness } from "../lib/providers/freshness.ts";
const now = Date.parse("2026-12-14T13:00:00Z");
const h = (d, p = 100, s = 100) => ({ newest_price: d === null ? null : new Date(now - d * 86_400_000).toISOString(), oldest_published_price: "2026-12-02T14:31:06Z", published: p, stale: s });
test("levels follow the age of the newest price", () => {
  assert.equal(providerFreshness("ksp", h(0), now).level, "ok");
  assert.equal(providerFreshness("ksp", h(6), now).level, "ok");
  assert.equal(providerFreshness("ksp", h(7), now).level, "warn");
  assert.equal(providerFreshness("ksp", h(13), now).level, "warn");
  assert.equal(providerFreshness("ksp", h(14), now).level, "critical");
});
test("unknown, never ok, when there is nothing to judge", () => {
  assert.equal(providerFreshness("ksp", h(null), now).level, "unknown");
  assert.equal(providerFreshness("ksp", h(1, 0, 0), now).level, "unknown");
});
test("describes the real 2026-12-02 import and does not change timestamps", () => {
  const f = providerFreshness("ksp", { newest_price: "2026-12-02T14:31:06Z", oldest_published_price: "2026-12-02T14:31:06Z", published: 45641, stale: 45641 }, now);
  assert.equal(f.level, "warn"); assert.equal(f.ageDays, 11); assert.equal(f.newestPriceAt, "2026-12-02T14:31:06Z");
});
