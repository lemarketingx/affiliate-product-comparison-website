// TACHLES FIT database functions (20261207120000_fit_engine.sql). Runs the real SQL in pglite.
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
async function product(db, id, over = {}) {
  const r = { title: "TEST FIXTURE מסנן HEPA לשואב Roborock S8", status: "rejected", reasons: "{brand}", orders: 300, price: 25, currency: "ILS", aff: "https://s.click.aliexpress.com/e/T" + id, missing: 0, manual: false, ...over };
  await db.query(`insert into dp_products (product_id, title, title_language, category_slug, category_label, image, images, product_url, affiliate_url,
      orders, status, reject_reasons, price, currency, price_observed_at, price_missing_count, manual_unpublished, first_seen_at, last_seen_at)
    values ($1, $2, 'he', 'home', 'בית', 'https://ae01.alicdn.com/kf/x.jpg', '[]', 'https://www.aliexpress.com/item/' || $1 || '.html', $3,
      $4, $5, $6::text[], $7, $8, now(), $9, $10, now(), now())`,
    [id, r.title, r.aff, r.orders, r.status, r.reasons, r.price, r.currency, r.missing, r.manual]);
}

test("candidates: only brand/sales rejections, enough orders, a link and an ILS price", async () => {
  const { db, rpc } = await freshDb();
  await product(db, "100001");
  await product(db, "100002", { reasons: "{brand,sales}", orders: 120 });
  await product(db, "100003", { reasons: "{price}" });
  await product(db, "100004", { orders: 99 });
  await product(db, "100005", { currency: "USD" });
  await product(db, "100006", { missing: 3 });
  await product(db, "100007", { manual: true });
  await product(db, "100008", { aff: null });
  await product(db, "100009", { title: "TEST FIXTURE מטען Anker 65W" });
  await product(db, "100010", { status: "unpublished", reasons: "{}" });
  const out = await rpc("dp_fit_candidates", { min_orders: 100 });
  assert.deepEqual(out.products.map((p) => p.product_id).sort(), ["100001", "100002"]);
  assert.deepEqual(out.offers, []);
});

test("decisions: approve, reject, clear; invalid values are refused", async () => {
  const { rpc } = await freshDb();
  await rpc("dp_fit_decide", { product_id: "100001", model: "roborock/s8", decision: "approve", kinds: ["filter"], origin: "compatible", note: "seller list photo" });
  await rpc("dp_fit_decide", { product_id: "100001", model: "roborock/s8", decision: "reject" });
  let list = await rpc("dp_fit_decisions_list", {});
  assert.equal(list.length, 1);
  assert.equal(list[0].decision, "reject");
  await rpc("dp_fit_decide", { product_id: "100001", model: "roborock/s8", decision: "clear" });
  assert.deepEqual(await rpc("dp_fit_decisions_list", {}), []);
  await assert.rejects(rpc("dp_fit_decide", { product_id: "abc", model: "roborock/s8", decision: "approve" }), /check constraint/);
  await assert.rejects(rpc("dp_fit_decide", { product_id: "100001", model: "Roborock S8", decision: "approve" }), /check constraint/);
  await assert.rejects(rpc("dp_fit_decide", { product_id: "100001", model: "roborock/s8", decision: "approve", kinds: ["battery"] }), /check constraint/);
});

test("sync replaces stored matches, and FIT products join the price queue", async () => {
  const { db, rpc } = await freshDb();
  await product(db, "100001");
  await product(db, "100002");
  await db.exec("update dp_products set price_check_at = null");
  assert.deepEqual(await rpc("dp_due_for_price", { limit: 10 }), [], "rejected products are not priced without FIT");
  const r = await rpc("dp_fit_sync", { matches: [{ product_id: "100001", model: "roborock/s8", level: "possible", method: "seller_title", kinds: ["filter"] }] });
  assert.equal(r.matches, 1);
  assert.deepEqual(await rpc("dp_due_for_price", { limit: 10 }), ["100001"]);
  await rpc("dp_fit_sync", { matches: [] });
  assert.deepEqual(await rpc("dp_due_for_price", { limit: 10 }), []);
  await assert.rejects(rpc("dp_fit_sync", { matches: [{ product_id: "100001", model: "roborock/s8", level: "certain", method: "seller_title" }] }), /check constraint/);
  // Each stored match keeps its basis: evidence, the manufacturer's page and the date it was checked.
  await rpc("dp_fit_sync", { matches: [
    { product_id: "100001", model: "roborock/s8", level: "verified", method: "part_number", kinds: ["filter"], evidence: "מק״ט היצרן RR-S7LW-01", source_url: "https://us.roborock.com/products/x", checked_at: "2026-12-06" },
    { product_id: "100002", model: "roborock/s8", level: "possible", method: "seller_title", kinds: ["filter"], evidence: "המוכר מציין", source_url: "javascript:alert(1)", checked_at: "yesterday" },
  ] });
  const rows = (await db.query("select product_id, evidence, source_url, checked_at::text from dp_fit_matches order by product_id")).rows;
  assert.deepEqual(rows.map((r) => [r.product_id, r.source_url, r.checked_at]), [["100001", "https://us.roborock.com/products/x", "2026-12-06"], ["100002", null, null]]);
});

test("anonymous counts and the admin report, including clicks per model and kind", async () => {
  const { db, rpc } = await freshDb();
  for (const e of [{ event: "view" }, { event: "search", model: "dreame/l10s-ultra", kind: "filter" }, { event: "search", model: "dreame/l10s-ultra", kind: "filter" },
    { event: "no_results", model: "dreame/l10s-ultra", kind: "filter" }, { event: "missing_model", query: "dreame l90" }]) await rpc("dp_fit_track", e);
  await assert.rejects(rpc("dp_fit_track", { event: "purchase" }), /check constraint/);
  await db.exec(`insert into dp_click_events (product_id, source, page) values ('100001', 'catalog', '/go/fit/dreame/l10s-ultra/filter'),
    ('100001', 'catalog', '/go/fit/dreame/l10s-ultra/filter'), ('100002', 'catalog', '/go/chargers')`);
  await db.exec(`insert into dp_click_events (product_id, source, page, is_test) values ('100001', 'catalog', '/go/fit/dreame/l10s-ultra/filter', true)`);
  const s = await rpc("dp_fit_stats", { days: 30 });
  assert.equal(s.totals.search, 2);
  assert.equal(s.totals.view, 1);
  assert.equal(s.clicks, 2, "test clicks and other placements are not counted");
  assert.deepEqual(s.by_model, [{ model: "dreame/l10s-ultra", searches: 2, no_results: 1, clicks: 2 }]);
  assert.deepEqual(s.missing_models, [{ query: "dreame l90", n: 1 }]);
  assert.deepEqual(s.clicks_by_model_kind, [{ model: "dreame/l10s-ultra", kind: "filter", n: 2 }]);
});

test("FIT tables are closed to anon and authenticated", async () => {
  const { db } = await freshDb();
  for (const t of ["dp_fit_decisions", "dp_fit_matches", "dp_fit_events"]) {
    const { rows } = await db.query(`select has_table_privilege('anon', 'public.${t}', 'select') a, has_table_privilege('authenticated', 'public.${t}', 'select') b`);
    assert.deepEqual(rows[0], { a: false, b: false }, t);
  }
  const { rows } = await db.query(`select has_function_privilege('anon', 'public.dp_fit_track(jsonb)', 'execute') a`);
  assert.equal(rows[0].a, false);
});

test("evidence migration: backward compatible, service role only, and the rollback restores the old sync", async () => {
  const { db, rpc } = await freshDb();
  await product(db, "100001");
  // An older app version sends no evidence keys: still accepted, columns stay null.
  assert.equal((await rpc("dp_fit_sync", { matches: [{ product_id: "100001", model: "roborock/s8", level: "possible", method: "seller_title", kinds: ["filter"] }] })).matches, 1);
  assert.deepEqual((await db.query("select evidence, source_url, checked_at from dp_fit_matches")).rows, [{ evidence: null, source_url: null, checked_at: null }]);
  for (const role of ["anon", "authenticated"]) {
    const r = (await db.query(`select has_function_privilege('${role}', 'public.dp_fit_sync(jsonb)', 'execute') ok`)).rows[0];
    assert.equal(r.ok, false, role);
  }
  await db.exec(await readFile(new URL("../supabase/rollbacks/20261207140000_fit_match_evidence.down.sql", import.meta.url), "utf8"));
  const cols = (await db.query("select column_name from information_schema.columns where table_name = 'dp_fit_matches' order by ordinal_position")).rows.map((r) => r.column_name);
  assert.deepEqual(cols, ["product_id", "model", "level", "method", "kinds", "matched_at"]);
  // After rollback the new app's payload (with evidence keys) still syncs.
  assert.equal((await rpc("dp_fit_sync", { matches: [{ product_id: "100001", model: "roborock/s8", level: "possible", method: "seller_title", kinds: ["filter"], evidence: "x", source_url: "https://us.roborock.com/p", checked_at: "2026-12-06" }] })).matches, 1);
});
