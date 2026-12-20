import test from "node:test";
import assert from "node:assert/strict";
import { buildReadiness, show } from "../lib/tachles/commercial-readiness.ts";

const by = (m) => Object.fromEntries(m.map((x) => [x.key, x]));
test("no data at all: every figure is unknown (null), never zero", () => {
  const m = buildReadiness({ items: null, link: null, specs: null, fit: null, baskets: null, events: null });
  for (const x of m) assert.equal(x.value, null, x.key);
  assert.equal(show(null), "לא ידוע");
});
test("counts come only from what is given; unmeasured items stay unknown", () => {
  const m = by(buildReadiness({
    items: [
      { price: "10", priceStatus: "current", image: "https://x.example/a.jpg", categorySlug: "a" },
      { price: null, priceStatus: "stale", image: "https://x.example/b.jpg", categorySlug: "a" },
      { price: null, priceStatus: "unknown", image: null, categorySlug: "b" },
    ],
    link: { published: 3, checked: 2, ok: 1, broken: 1 }, specs: { verified: 1, unverified: 4 }, fit: { verified: 2, possible: 5 },
    baskets: { full: 0, partial: 1, planning: 2, none: 0 }, events: { search: 10, noResults: 3, noSolution: null },
  }));
  assert.equal(m.valid_price.value, 1); assert.equal(m.stale_price.value, 1); assert.equal(m.no_price.value, 1);
  assert.equal(m.images_missing.value, 1); assert.equal(m.images_loading.value, null, "loading is not measured");
  assert.equal(m.links_ok.value, 1); assert.equal(m.links_ok.of, 3);
  assert.equal(m.specs_verified.value, 1); assert.equal(m.specs_verified.of, 5);
  assert.equal(m.fit_seller.value, 5); assert.notEqual(m.fit_seller.label, m.fit_verified.label);
  assert.equal(m.projects_no_solution.value, null);
  assert.equal(m.categories_not_ready.value, 2, "both categories have fewer than 3 priced products");
  assert.equal(show(m.links_ok.value, m.links_ok.of), "1 מתוך 3");
});
