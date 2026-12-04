// Full KSP catalog (20261203140000): eligibility, brand detection, search, filters, sort, paging,
// freshness alerts without automatic hiding, admin health. Runs the real SQL in pglite.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

async function freshDb() {
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role;");
  const dir = new URL("../supabase/migrations/", import.meta.url);
  for (const f of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) await db.exec(await readFile(new URL(f, dir), "utf8"));
  const rpc = async (fn, args) => (await db.query(`select public.${fn}($1::jsonb) as r`, [JSON.stringify(args ?? {})])).rows[0].r;
  return { db, rpc };
}
const daysAgo = (d) => new Date(Date.now() - d * 86400_000).toISOString();
const img = (u) => `https://img.ksp.co.il/item/${u}/b_1.jpg`;
const row = (uin, name, over = {}) => ({ external_id: String(uin), name, brand: null, category: "מחשבים וסלולר", price: 100, list_price: null,
  commission_percent: 4, commission_amount: 4, affiliate_url: `https://ksp.co.il/appkey/22461/item/${uin}`, image_url: img(uin),
  observed_at: daysAgo(1), verified_at: null, ...over });
const seed = (rpc, items) => rpc("dp_offer_upsert", { provider: "ksp", data_source: "paste", items });
const ids = (page) => page.items.map((o) => o.external_id);

test("brand detection: whole words, curated list, never after a compatibility phrase", async () => {
  const { db } = await freshDb();
  const b = async (name) => (await db.query("select public.dp_detect_brand($1) b", [name])).rows[0].b;
  assert.equal(await b("שואב אבק רובוטי Xiaomi Robot Vacuum 6 Max"), "Xiaomi");
  assert.equal(await b("אוזניות אלחוטיות Soundcore by Anker"), "Soundcore", "first brand in the name wins");
  assert.equal(await b("מגן מסך תואם ל-Samsung Galaxy S24"), null);
  assert.equal(await b("מטען וספק כוח Jupio לסוללת מצלמה Sony NP-FZ100"), null);
  assert.equal(await b("רצועה עבור Apple Watch 45mm"), null);
  assert.equal(await b("מזגן 1HP אינוורטר"), null, "no partial-word matches");
  assert.equal(await b("Samsungite case"), null);
  assert.equal(await b("מכונת גילוח Braun Series 9"), "Braun");
});

test("unified taxonomy and restricted products", async () => {
  const { db } = await freshDb();
  const tc = async (c) => (await db.query("select public.dp_tc_category($1) t", [c])).rows[0].t;
  assert.equal(await tc("סאונד"), "audio");
  assert.equal(await tc("קפה ותה"), "kitchen");
  assert.equal(await tc("לא קיים"), null);
  assert.equal(await tc(null), null);
  const r = async (c, n) => (await db.query("select public.dp_offer_restricted($1, $2) r", [c, n])).rows[0].r;
  assert.equal(await r("פארם", "שמפו"), true, "pharmacy is held as a whole");
  assert.equal(await r("לבית", "סיגריה אלקטרונית"), true);
  assert.equal(await r("למטבח", "מקרר יין 12 בקבוקים"), false, "a wine fridge is an appliance");
  assert.equal(await r("כלי עבודה", "אקדח דבק חם"), false);
});

test("publishing eligible drafts in batches, with a reason for every held draft", async () => {
  const { rpc } = await freshDb();
  await seed(rpc, [
    row(1001, "אוזניות Sony WH-1000XM5"), row(1002, "מטען Anker 65W"), row(1003, "כבל USB-C"),
    row(2001, "שמפו לשיער", { category: "פארם" }), row(2002, "מוצר ללא קטגוריה", { category: null }),
    row(2003, "פריט בלי תמונה", { image_url: null }), row(2004, "תמונה חיצונית", { image_url: "https://evil.example/x.jpg" }),
    row(2005, "123", {}), row(2006, "חסר מחיר", { price: null }),
  ]);
  const dry = await rpc("dp_offer_publish_eligible", { dry_run: true });
  assert.deepEqual([dry.published, dry.remaining_eligible], [0, 3]);
  assert.deepEqual(dry.held, { restricted: 1, no_category: 1, no_image: 2, bad_name: 1, no_price: 1 });
  const first = await rpc("dp_offer_publish_eligible", { limit: 2 });
  assert.deepEqual([first.published, first.remaining_eligible], [2, 1], "a batch never exceeds its limit");
  const second = await rpc("dp_offer_publish_eligible", { limit: 2 });
  assert.deepEqual([second.published, second.remaining_eligible], [1, 0]);
  const health = await rpc("dp_offer_catalog_health", {});
  assert.deepEqual([health.total, health.published, health.draft, health.no_price, health.no_image], [9, 3, 6, 1, 1]);
  await rpc("dp_offer_set_status", { provider: "ksp", ids: ["1003"], status: "disabled" });
  assert.equal((await rpc("dp_offer_publish_eligible", {})).published, 0, "a disabled offer is never re-published by the batch");
});

test("public page: full-text search, filters, sort, real totals, paging beyond the first page", async () => {
  const { rpc } = await freshDb();
  const items = [];
  for (let i = 0; i < 130; i++) items.push(row(3000 + i, `מטען קיר מהיר ${i} Anker`, { price: 100 + i, list_price: i % 10 === 0 ? 300 + i : null }));
  items.push(row(4001, "שואב אבק רובוטי Dreame L10", { category: "מוצרי חשמל", price: 2500, list_price: 3000 }));
  items.push(row(4002, "רמקול נייד JBL Flip 6", { category: "סאונד", price: 399 }));
  await seed(rpc, items);
  await rpc("dp_offer_publish_eligible", {});
  const all = await rpc("dp_offers_public_page", { limit: 48 });
  assert.equal(all.total, 132);
  assert.equal(all.items.length, 48);
  const p3 = await rpc("dp_offers_public_page", { limit: 48, offset: 96, sort: "price_asc" });
  assert.equal(p3.items.length, 36, "the last page holds the rest");
  assert.ok(p3.items.every((o, i, a) => i === 0 || Number(a[i - 1].price) <= Number(o.price)), "sorted by price");
  assert.deepEqual(ids(await rpc("dp_offers_public_page", { q: "שואב רובוטי" })), ["4001"], "every word must match");
  assert.deepEqual(ids(await rpc("dp_offers_public_page", { q: "שוא" })), ["4001"], "prefix match");
  assert.deepEqual(ids(await rpc("dp_offers_public_page", { q: "jbl" })), ["4002"], "case-insensitive");
  assert.equal((await rpc("dp_offers_public_page", { q: "'\"()&|!:*" })).total, 132, "punctuation-only search is no search");
  assert.deepEqual(ids(await rpc("dp_offers_public_page", { tc: "audio" })), ["4002"]);
  assert.deepEqual(ids(await rpc("dp_offers_public_page", { brand: "dreame" })), ["4001"]);
  assert.equal((await rpc("dp_offers_public_page", { min: 200, max: 500 })).total, 30 + 1, "30 chargers at 200..229 and the speaker");
  const sale = await rpc("dp_offers_public_page", { sale: true, sort: "discount" });
  assert.equal(sale.total, 14);
  assert.ok(sale.items.every((o, i, a) => o.discount_pct >= 1 && (i === 0 || a[i - 1].discount_pct >= o.discount_pct)));
  const one = (await rpc("dp_offers_public_page", { external_id: "3129" })).items[0];
  assert.equal(one.external_id, "3129", "any offer resolves by UIN, not only the first page");
  for (const k of ["commission_amount", "commission_percent", "hold_reason", "status", "search"]) assert.ok(!(k in one), k + " is never public");
  const f = await rpc("dp_offers_public_facets", {});
  assert.deepEqual(f.tc, { tech: 130, appliances: 1, audio: 1 });
  assert.deepEqual(f.brand.map(([b]) => b).slice(0, 3), ["Anker", "Dreame", "JBL"]);
  assert.equal(f.sale, 14);
  assert.deepEqual((await rpc("dp_offers_public_facets", { tc: "tech" })).cat, [["מחשבים וסלולר", 130]]);
});

test("old prices remain visible while admin receives freshness alerts", async () => {
  const { rpc } = await freshDb();
  await seed(rpc, [row(5001, "מטען Anker", { observed_at: daysAgo(2) }), row(5002, "מטען Belkin", { observed_at: daysAgo(10) }),
    row(5003, "מטען Baseus", { observed_at: daysAgo(20) })]);
  await rpc("dp_offer_publish_eligible", {});
  assert.deepEqual(ids(await rpc("dp_offers_public_page", { sort: "new" })).sort(), ["5001", "5002", "5003"], "all published prices remain visible");
  assert.deepEqual(ids(await rpc("dp_offers_public_page", { pause_days: 5 })).sort(), ["5001", "5002", "5003"]);
  assert.equal((await rpc("dp_offers_public_facets", { pause_days: 1 })).total, 3);
  const h = await rpc("dp_offer_catalog_health", { alert_days: 7, pause_days: 14 });
  assert.deepEqual([h.stale, h.paused], [2, 0]);
  const stale = await rpc("dp_offers_admin_page", { issue: "stale", alert_days: 7 });
  assert.deepEqual(stale.items.map((o) => o.external_id).sort(), ["5002", "5003"]);
  assert.ok("commission_amount" in stale.items[0], "admin keeps the commission");
  // A fresh import updates the same visible UIN.
  await seed(rpc, [row(5003, "מטען Baseus", { observed_at: daysAgo(0), price: 90 })]);
  assert.deepEqual(ids(await rpc("dp_offers_public_page", { q: "baseus" })), ["5003"]);
});

test("the TypeScript brand detector matches the SQL one (same list, same decisions)", async () => {
  const { KNOWN_BRANDS, detectBrand } = await import("../lib/providers/brands.ts");
  // The newest migration that defines dp_detect_brand is the one in force.
  const dir = new URL("../supabase/migrations/", import.meta.url);
  let sql = "";
  for (const f of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
    const text = await readFile(new URL(f, dir), "utf8");
    if (text.includes("create or replace function public.dp_detect_brand")) sql = text;
  }
  const arr = sql.slice(sql.indexOf("unnest(array[") + 13, sql.indexOf("]) with ordinality"));
  assert.deepEqual([...arr.matchAll(/'([^']+)'/g)].map((m) => m[1]), [...KNOWN_BRANDS]);
  const { db } = await freshDb();
  for (const name of ["שואב אבק רובוטי Xiaomi Robot Vacuum 6 Max", "אוזניות Soundcore by Anker", "מגן מסך תואם ל-Samsung Galaxy S24",
    "מטען Jupio לסוללת מצלמה Sony NP-FZ100", "רצועה עבור Apple Watch", "מזגן 1HP", "TP-Link Deco M5", "Oral-B iO 9", "LEGO Technic 42143",
    "מקרן קול Harman Kardon Aura", "Dreamer Pro Gaming Chair", "Nivea - קרם לחות", "שמפו Head & Shoulders", "Dr. Fischer - קרם ידיים", "דאודורנט רול-און Nivea", "כבל ל-Apple Lightning", "case for iPhone by Belkin", "כיסוי ל- Galaxy של Samsung"]) {
    const s = (await db.query("select public.dp_detect_brand($1) b", [name])).rows[0].b;
    assert.equal(detectBrand(name), s, name);
  }
});
