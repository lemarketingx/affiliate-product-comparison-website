// Release decisions 2026-12-03 (20261203200000): implausible previous prices, anonymous view counts and the
// admin performance report. Runs the real SQL in pglite.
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
const row = (uin, over = {}) => ({ external_id: String(uin), name: `מטען Anker ${uin}`, brand: "Anker", category: "מחשבים וסלולר", price: 100,
  list_price: null, commission_percent: 4, commission_amount: 4, affiliate_url: `https://ksp.co.il/appkey/22461/item/${uin}`,
  image_url: `https://ksp.co.il/shop/items/${uin}.jpg`, observed_at: daysAgo(1), verified_at: null, ...over });
async function seedPublished(rpc, items) {
  await rpc("dp_offer_upsert", { provider: "ksp", data_source: "csv", items });
  await rpc("dp_offer_set_status", { provider: "ksp", ids: items.map((i) => i.external_id), status: "published" });
}

test("a previous price above 4x the price is kept but never shown as a discount", async () => {
  const { db, rpc } = await freshDb();
  await seedPublished(rpc, [row(1001, { price: 79.9, list_price: 999 }), row(1002, { price: 60, list_price: 100 }), row(1003, { price: 25, list_price: 100 })]);
  const page = await rpc("dp_offers_public_page", { sort: "price_asc" });
  const byId = Object.fromEntries(page.items.map((i) => [i.external_id, i]));
  assert.equal(byId["1001"].list_price, null, "92% off cannot be verified: current price only");
  assert.equal(byId["1001"].discount_pct, null);
  assert.equal(Number(byId["1002"].list_price), 100);
  assert.equal(byId["1002"].discount_pct, 40);
  assert.equal(byId["1003"].discount_pct, 75, "exactly 4x is still shown");
  assert.equal((await rpc("dp_offers_public_page", { sale: true })).total, 2, "the sale filter skips the implausible one");
  assert.equal((await db.query("select list_price::text from public.dp_provider_offers where external_id = '1001'")).rows[0].list_price, "999.00", "stored value kept");
});

test("views: only known pages, product ids only on AliExpress product pages, aggregated per day", async () => {
  const { db, rpc } = await freshDb();
  for (let i = 0; i < 3; i++) await rpc("dp_record_view", { page: "/go/ksp/israel" });
  await rpc("dp_record_view", { page: "/go", product_id: "1005006000000001" });
  await assert.rejects(rpc("dp_record_view", { page: "/admin" }));
  await assert.rejects(rpc("dp_record_view", { page: "/go/ksp/israel", product_id: "123456" }));
  const rows = (await db.query("select page, product_id, views from public.dp_page_views order by page")).rows;
  assert.deepEqual(rows, [{ page: "/go", product_id: "1005006000000001", views: 1 }, { page: "/go/ksp/israel", product_id: "", views: 3 }]);
  for (const fn of ["dp_record_view(jsonb)", "dp_performance_report(jsonb)"])
    assert.equal((await db.query("select has_function_privilege('anon', $1, 'execute') a", ["public." + fn])).rows[0].a, false, fn);
  const grants = (await db.query("select grantee from information_schema.role_table_grants where table_name = 'dp_page_views'")).rows.map((g) => g.grantee);
  assert.ok(!grants.includes("anon") && !grants.includes("authenticated"));
});

test("performance report: daily clicks per provider, CTR, provider-reported revenue and conversion, catalog health", async () => {
  const { db, rpc } = await freshDb();
  await seedPublished(rpc, [row(2001), row(2002, { observed_at: daysAgo(12) }), row(2003, { observed_at: daysAgo(20) })]);
  await db.exec("update public.dp_provider_offers set image_url = null where external_id = '2001'");
  for (let i = 0; i < 4; i++) await rpc("dp_record_view", { page: "/go/ksp/israel" });
  await rpc("dp_record_offer_click", { provider: "ksp", external_id: "2001", source: "catalog", page: "/go/ksp/israel" });
  await rpc("dp_record_offer_click", { provider: "ksp", external_id: "2002", source: "catalog", page: "/go/ksp/israel" });
  let r = await rpc("dp_performance_report", { days: 30 });
  assert.deepEqual(r.revenue, [], "no orders: no revenue and no conversion rate");
  assert.deepEqual(r.ctr_by_page, [{ page: "/go/ksp/israel", views: 4, clicks: 2 }]);
  assert.equal(r.clicks_by_day.length, 1);
  assert.equal(r.clicks_by_day[0].provider, "ksp");
  assert.equal(r.clicks_by_day[0].clicks, 2);
  assert.equal(r.missing_images.published, 1);
  assert.equal(r.missing_images.items[0].external_id, "2001");
  assert.equal(r.price_expiry.expired, 1, "20 days old: already hidden");
  assert.equal(r.price_expiry.within_3_days, 1, "12 days old: hidden in 2 days");
  await rpc("dp_report_upsert", { provider: "ksp", items: [
    { order_id: "A1", ordered_at: daysAgo(1), status: "paid", commission: 12.5, order_amount: 300 },
    { order_id: "A2", ordered_at: daysAgo(2), status: "pending", commission: 4, order_amount: 100 },
    { order_id: "A3", ordered_at: daysAgo(2), status: "canceled", commission: 9, order_amount: 200 }] });
  r = await rpc("dp_performance_report", { days: 30 });
  assert.equal(r.revenue.length, 1);
  assert.equal(r.revenue[0].orders, 2, "canceled orders do not count");
  assert.equal(Number(r.revenue[0].commission_paid), 12.5);
  assert.equal(Number(r.revenue[0].commission_pending), 4);
  assert.equal(r.revenue[0].clicks, 2);
});

test("FIT views are counted per model and joined with that model's clicks, whatever the accessory kind", async () => {
  const { rpc } = await freshDb();
  await seedPublished(rpc, [row(3001)]);
  for (let i = 0; i < 5; i++) await rpc("dp_record_view", { page: "/go/fit/dreame/l10s-ultra" });
  await rpc("dp_record_view", { page: "/go/fit" });
  await assert.rejects(rpc("dp_record_view", { page: "/go/fit/dreame" }));
  await assert.rejects(rpc("dp_record_view", { page: "/go/fit/dreame/l10s-ultra/filter" }));
  for (const kind of ["filter", "main_brush"])
    await rpc("dp_record_offer_click", { provider: "ksp", external_id: "3001", source: "catalog", page: "/go/fit/dreame/l10s-ultra/" + kind });
  const r = await rpc("dp_performance_report", { days: 30 });
  assert.deepEqual(r.ctr_by_page, [{ page: "/go/fit/dreame/l10s-ultra", views: 5, clicks: 2 }, { page: "/go/fit", views: 1, clicks: 0 }]);
});
