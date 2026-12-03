import test from "node:test";
import assert from "node:assert/strict";
import { parseMarket, marketHref, filterOffers, PROVIDER_MARKET } from "../lib/providers/market.ts";
import { parseViewParams, filterCatalog, viewHref } from "../lib/aliexpress/catalog-view.ts";

test("market parsing and links keep the other filters", () => {
  assert.deepEqual([parseMarket("il"), parseMarket(["abroad"]), parseMarket("x"), parseMarket(undefined)], ["il", "abroad", "all", "all"]);
  assert.equal(marketHref("/deals", "il", { q: "שואב", page: 3, brand: "" }), "/deals?q=%D7%A9%D7%95%D7%90%D7%91&market=il");
  assert.equal(marketHref("/deals", "all", { market: "il" }), "/deals");
  assert.deepEqual([PROVIDER_MARKET.ksp.market, PROVIDER_MARKET.aliexpress.market], ["il", "abroad"]);
});

test("offer search uses every word across name, brand, model and category; brand is exact", () => {
  const offers = [
    { name: "שואב רובוטי Robot Vacuum 6 Max", brand: "Xiaomi", model: "6 Max", category: "שואבים", price: 4679 },
    { name: "זוג מסננים E10", brand: "Xiaomi", model: null, category: "אביזרים", price: 58 },
    { name: "Dreame H60 GT", brand: "Dreame", model: null, category: null, price: null },
  ];
  assert.equal(filterOffers(offers, { q: "xiaomi max" }).length, 1);
  assert.equal(filterOffers(offers, { q: "שואבים" }).length, 1);
  assert.equal(filterOffers(offers, { brandName: "xiaomi" }).length, 2);
  assert.deepEqual(filterOffers(offers, { min: 50, max: 100 }).map((o) => o.model ?? o.name), ["זוג מסננים E10"]);
  assert.equal(filterOffers(offers, { max: 10000 }).length, 2, "no price: excluded from a price range, never guessed");
  assert.equal(filterOffers(offers, { min: 50, shownPrice: () => null }).length, 0, "a withheld (stale) price is not in range");
});

test("catalog price range: parsed, swapped when reversed, kept in links, items without price excluded", () => {
  const p = parseViewParams({ min: "₪1,000", max: "200" }, [], []);
  assert.deepEqual([p.min, p.max], [200, 1000]);
  assert.equal(parseViewParams({ min: "abc", max: "" }, [], []).min, undefined);
  assert.equal("max" in parseViewParams({ max: "" }, [], []), false);
  const items = [{ title: "a", categorySlug: "x", orders: 1, price: "150" }, { title: "b", categorySlug: "x", orders: 1, price: "500" }, { title: "c", categorySlug: "x", orders: 1, price: null }];
  assert.deepEqual(filterCatalog(items, { q: "", cat: "", sort: "popular", page: 1, min: 200 }).items.map((i) => i.title), ["b"]);
  assert.deepEqual(filterCatalog(items, { q: "", cat: "", sort: "popular", page: 1, max: 1000 }).items.map((i) => i.title), ["a", "b"]);
  assert.equal(filterCatalog(items, { q: "", cat: "", sort: "popular", page: 1 }).items.length, 3, "no range: unchanged");
  assert.equal(viewHref("/deals", { q: "", min: 100, max: 300 }), "/deals?min=100&max=300");
});
