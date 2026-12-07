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
  await rpc("dp_fit_sync", { matches: [{ product_id: "100002", model: "roborock/s8", level: "possible", method: "seller_title", kinds: ["filter"] }] });
  assert.deepEqual(await rpc("dp_due_for_price", { limit: 10 }), ["100002"], "a product no longer matched leaves the FIT price queue");
  await assert.rejects(rpc("dp_fit_sync", { matches: [{ product_id: "100001", model: "roborock/s8", level: "certain", method: "seller_title" }] }), /FIT_SYNC_INVALID/);
  // Each stored match keeps its basis: evidence, the manufacturer's page and the date it was checked.
  await rpc("dp_fit_sync", { matches: [
    { product_id: "100001", model: "roborock/s8", level: "verified", method: "part_number", kinds: ["filter"], evidence: "מק״ט היצרן RR-S7LW-01", source_url: "https://us.roborock.com/products/x", checked_at: "2026-12-06" },
    { product_id: "100002", model: "roborock/s8", level: "possible", method: "seller_title", kinds: ["filter"], evidence: "המוכר מציין", source_url: "javascript:alert(1)", checked_at: "yesterday" },
  ] });
  const rows = (await db.query("select product_id, evidence, source_url, checked_at::text from dp_fit_matches order by product_id")).rows;
  assert.deepEqual(rows.map((r) => [r.product_id, r.source_url, r.checked_at]), [["100001", "https://us.roborock.com/products/x", "2026-12-06"], ["100002", null, null]]);
});

test("sync refuses empty, partial or malformed input and leaves stored matches and decisions untouched", async () => {
  const { db, rpc } = await freshDb();
  const ids = Array.from({ length: 60 }, (_, i) => String(200000 + i));
  for (const id of ids) await product(db, id);
  const row = (id, over = {}) => ({ product_id: id, model: "roborock/s8", level: "possible", method: "seller_title", kinds: ["filter"], ...over });
  assert.equal((await rpc("dp_fit_sync", { matches: ids.map((id) => row(id)) })).matches, 60);
  await rpc("dp_fit_decide", { product_id: ids[0], model: "roborock/s8", decision: "approve", kinds: ["filter"] });
  await rpc("dp_fit_decide", { product_id: ids[1], model: "roborock/s8", decision: "reject" });
  const count = async () => Number((await db.query("select count(*) n from dp_fit_matches")).rows[0].n);
  const bad = [
    [{}, /FIT_SYNC_INVALID/],
    [{ matches: "x" }, /FIT_SYNC_INVALID/],
    [{ matches: [] }, /FIT_SYNC_EMPTY/],
    [{ matches: [row(ids[0]), "x"] }, /FIT_SYNC_INVALID/],
    [{ matches: [row(ids[0], { product_id: "abc" })] }, /FIT_SYNC_INVALID/],
    [{ matches: [row(ids[0], { model: "Roborock S8" })] }, /FIT_SYNC_INVALID/],
    [{ matches: [row(ids[0], { level: "verified", method: "seller_title" })] }, /FIT_SYNC_INVALID/, "a seller claim can never be stored as verified"],
    [{ matches: [row(ids[0], { kinds: ["charger"] })] }, /FIT_SYNC_INVALID/],
    [{ matches: [row(ids[0], { kinds: "filter" })] }, /FIT_SYNC_INVALID/],
    [{ matches: [row("999999")] }, /FIT_SYNC_INVALID/, "unknown product"],
    [{ matches: ids.slice(0, 20).map((id) => row(id)) }, /FIT_SYNC_SHRINK/, "a partial read cannot drop most matches"],
  ];
  for (const [args, re, why] of bad) {
    await assert.rejects(rpc("dp_fit_sync", args), re, why ?? JSON.stringify(args).slice(0, 80));
    assert.equal(await count(), 60, "nothing changed");
  }
  // A deliberate admin re-sync may shrink the set.
  assert.equal((await rpc("dp_fit_sync", { matches: ids.slice(0, 20).map((id) => row(id)), allow_shrink: true })).matches, 20);
  const decisions = (await rpc("dp_fit_decisions_list", {})).map((d) => [d.product_id, d.decision]).sort();
  assert.deepEqual(decisions, [[ids[0], "approve"], [ids[1], "reject"]], "sync never touches admin decisions");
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
