import test from "node:test";
import assert from "node:assert/strict";
import { encodeCatalogCache, decodeCatalogCache } from "../lib/catalog-store/cache-codec.ts";

test("a full catalog larger than 2MB is cached losslessly below the item limit", () => {
  const rows = Array.from({ length: 1200 }, (_, i) => ({
    product_id: String(1005000000000000 + i),
    title: "כבל טעינה USB C Baseus למחשב ולטלפון " + i,
    price: i / 10,
    currency: "ILS",
    images: Array.from({ length: 4 }, (_, j) =>
      "https://ae01.alicdn.com/kf/" + i + "/" + j + "/" + "image".repeat(90) + ".jpg"),
    image: "https://ae01.alicdn.com/kf/" + i + "/cover.jpg",
    affiliate_url: "https://s.click.aliexpress.com/e/" + i,
    last_seen_at: "2026-11-23T12:00:00.000Z",
  }));
  const rawBytes = Buffer.byteLength(JSON.stringify(rows));
  assert.ok(rawBytes > 2 * 1024 * 1024, "fixture must reproduce the original cache overflow");
  const encoded = encodeCatalogCache(rows);
  assert.ok(Buffer.byteLength(JSON.stringify(encoded)) < 2 * 1024 * 1024, "compressed Next cache item fits");
  assert.deepEqual(decodeCatalogCache(encoded), rows, "all images, timestamps and prices are unchanged");
});
test("broken cached data is rejected, never silently substituted", () => {
  assert.throws(() => decodeCatalogCache("invalid"));
});

test("the store catalog limit (2000 rows of realistic, low-redundancy data) still fits the cache item limit", () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647);
  const hex = (n) => Array.from({ length: n }, () => (rnd() % 16).toString(16)).join("");
  const words = "מטען כבל אוזניות שואב רובוטי מברשת פילטר מטלית אלחוטי מהיר USB-C Baseus UGREEN Xiaomi Roborock Dreame מקורי חלופי ערכה".split(" ");
  const url = () => `https://ae-pic-a1.aliexpress-media.com/kf/S${hex(32)}/${hex(40)}.jpg_${hex(12)}.avif`;
  const rows = Array.from({ length: 2000 }, (_, i) => ({
    product_id: String(1005000000000000 + i),
    title: Array.from({ length: 140 }, () => words[rnd() % words.length]).join(" "),
    shop_name: "Store " + hex(10), category_slug: "home", category_label: "מותגים לבית",
    image: url(), images: [url(), url(), url(), url()],
    product_url: `https://www.aliexpress.com/item/${1005000000000000 + i}.html?${hex(60)}`,
    affiliate_url: `https://s.click.aliexpress.com/e/_${hex(22)}`,
    orders: rnd() % 9000, price: (rnd() % 20000) / 100, currency: "ILS", sku_id: String(12000000000000000 + rnd()),
    price_observed_at: "2026-12-02T03:00:00.000Z", last_seen_at: "2026-12-02T03:00:00.000Z",
  }));
  const rawBytes = Buffer.byteLength(JSON.stringify(rows));
  assert.ok(rawBytes / rows.length > 2400, "rows are at least as large as production rows (~2.5 KB)");
  const encoded = encodeCatalogCache(rows);
  assert.ok(Buffer.byteLength(JSON.stringify(encoded)) < 2 * 1024 * 1024, "compressed cache item for 2000 rows fits");
  assert.equal(decodeCatalogCache(encoded).length, 2000);
});
