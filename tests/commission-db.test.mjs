// Commission import migration, run after every earlier migration (real order) in pglite.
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
const row = (id, over = {}) => ({ order_id: id, status: "pending", commission: 10, currency: "USD", ordered_at: "2026-12-01T10:00:00Z", order_amount: 100, product_id: null, ...over });
const imp = (rows, over = {}) => ({ provider: "aliexpress", file_name: "r.csv", file_kind: "csv", file_sha256: "a".repeat(64), rows, rejected: [], mapping: {}, ...over });

test("new rows, unchanged re-import, status change and cancellation are all recorded", async () => {
  const { db, rpc } = await freshDb();
  let r = await rpc("dp_commission_import", imp([row("A1"), row("A2", { commission: 5.5 })]));
  assert.deepEqual([r.created, r.updated, r.unchanged], [2, 0, 0]);
  r = await rpc("dp_commission_import", imp([row("A1"), row("A2", { commission: 5.5 })]));
  assert.deepEqual([r.created, r.updated, r.unchanged], [0, 0, 2], "same file again changes nothing");
  r = await rpc("dp_commission_import", imp([row("A1", { status: "paid" }), row("A2", { status: "canceled", commission: 5.5 })]));
  assert.equal(r.updated, 2);
  assert.deepEqual(r.changes.map((c) => c.to).sort(), ["canceled", "paid"]);
  const ev = (await db.query("select kind, old_status, new_status from dp_commission_events where order_id='A1' order by id")).rows;
  assert.deepEqual(ev.map((e) => e.kind), ["created", "status_changed"]);
  assert.equal((await db.query("select count(*)::int n from dp_commissions")).rows[0].n, 2, "no duplicate rows");
  // paid → canceled after payment is surfaced
  await rpc("dp_commission_import", imp([row("A1", { status: "canceled" })]));
  assert.equal((await rpc("dp_commission_dashboard", {})).canceled_after_paid, 1);
});

test("original currency and amount are kept; ILS equivalent only with an admin-supplied rate, source and date", async () => {
  const { db, rpc } = await freshDb();
  await rpc("dp_commission_import", imp([row("U1", { commission: 12.34 })]));
  let x = (await db.query("select original_amount, original_currency, ils_amount, fx_rate from dp_commissions where order_id='U1'")).rows[0];
  assert.deepEqual([Number(x.original_amount), x.original_currency, x.ils_amount, x.fx_rate], [12.34, "USD", null, null]);
  await rpc("dp_commission_import", imp([row("U2", { commission: 10, fx_rate: 3.5, fx_source: "admin-entered: bank statement", fx_date: "2026-12-02" })]));
  x = (await db.query("select ils_amount, fx_source from dp_commissions where order_id='U2'")).rows[0];
  assert.equal(Number(x.ils_amount), 35);
  await assert.rejects(rpc("dp_commission_import", imp([row("U3", { fx_rate: 3.5 })])), /FX_NOT_VERIFIED/);
  // the table itself refuses an ILS figure for USD without a rate
  await assert.rejects(db.query("insert into dp_commissions (provider, order_id, status, original_amount, original_currency, ils_amount) values ('aliexpress','Z','paid',1,'USD',3)"));
});

test("KSP must be ILS, unknown statuses and currencies are refused, only service_role can call", async () => {
  const { db, rpc } = await freshDb();
  await assert.rejects(rpc("dp_commission_import", imp([row("K1", { currency: "USD" })], { provider: "ksp" })), /INVALID_CURRENCY/);
  await assert.rejects(rpc("dp_commission_import", imp([row("K2", { status: "weird" })])), /INVALID_STATUS/);
  await assert.rejects(rpc("dp_commission_import", imp([row("K3", { currency: "EUR" })])), /INVALID_CURRENCY/);
  await assert.rejects(rpc("dp_commission_import", { ...imp([row("K4")]), provider: "other" }), /INVALID_PROVIDER/);
  const g = (await db.query(`select has_function_privilege('anon','public.dp_commission_import(jsonb)','execute') a,
    has_function_privilege('authenticated','public.dp_commission_dashboard(jsonb)','execute') b,
    has_function_privilege('service_role','public.dp_commission_import(jsonb)','execute') s,
    has_table_privilege('anon','public.dp_commissions','select') t`)).rows[0];
  assert.deepEqual([g.a, g.b, g.s, g.t], [false, false, true, false]);
  const rls = (await db.query("select relrowsecurity from pg_class where relname in ('dp_commissions','dp_commission_imports','dp_commission_events')")).rows;
  assert.ok(rls.length === 3 && rls.every((x) => x.relrowsecurity));
});

test("history records counts and the error report; the error report is capped", async () => {
  const { rpc } = await freshDb();
  const rejected = Array.from({ length: 600 }, (_, i) => ({ line: i + 2, code: "bad_status", message: "x" }));
  await rpc("dp_commission_import", imp([row("H1")], { rejected, duplicates_in_file: 2 }));
  const h = await rpc("dp_commission_history", {});
  assert.equal(h.length, 1);
  assert.deepEqual([h[0].rows_total, h[0].rows_rejected, h[0].rows_duplicate, h[0].errors], [601, 600, 2, 500]);
  assert.equal((await rpc("dp_commission_import_errors", { id: h[0].id })).length, 500);
});

test("dashboard links orders to clicks on the same product id only, by engine, never mixing currencies", async () => {
  const { db, rpc } = await freshDb();
  await db.exec(`insert into dp_click_events (product_id, source, page, provider, created_at) values
    ('1005000000001','catalog','/go/fit/roborock/s8/filter','aliexpress','2026-11-25T10:00:00Z'),
    ('1005000000001','catalog','/go','aliexpress','2026-11-20T10:00:00Z'),
    ('1005000000002','catalog','/go/check','aliexpress','2026-10-01T10:00:00Z')`);
  await rpc("dp_commission_import", imp([
    row("L1", { product_id: "1005000000001", status: "paid" }),
    row("L2", { product_id: "1005000000002", status: "paid" }),   // click is older than 30 days
    row("L3", { product_id: null, status: "pending", currency: "ILS", commission: 7 }),
  ], { }));
  const d = await rpc("dp_commission_dashboard", { days: 365 });
  assert.deepEqual([d.linked.orders, d.linked.with_product_id, d.linked.with_clicks_before], [3, 2, 1]);
  assert.equal(d.by_engine.fit, 1);
  assert.equal(d.by_engine.unlinked, 2);
  const cur = new Set(d.totals.map((t) => t.original_currency));
  assert.deepEqual([...cur].sort(), ["ILS", "USD"], "currencies stay separate rows");
});
