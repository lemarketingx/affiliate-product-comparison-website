// POST-ACTIVATION check, run only after the owner approved creating dp_preview_ro in production. Read-only: it connects through
// the pooler URL the Preview will use and proves, with real calls, what that login can and cannot do. Writes nothing.
//   DEALPILOT_PREVIEW_DATABASE_URL='postgres://dp_preview_ro.<ref>:<password>@<pooler-host>:6543/postgres' node scripts/preview-role-live-check.mjs
// The URL is read from the environment (a GitHub secret / local env); it is never printed.
import pg from "pg";
const url = process.env.DEALPILOT_PREVIEW_DATABASE_URL;
if (!url) { console.error("DEALPILOT_PREVIEW_DATABASE_URL is not set"); process.exit(2); }
if (!/\/\/dp_preview_ro(\.[a-z0-9]+)?:/.test(url)) { console.error("refusing: the login must be dp_preview_ro"); process.exit(2); }
const c = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: true }, statement_timeout: 15000 });
await c.connect();
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); };
const ro = async (sql, params = []) => { await c.query("begin read only"); try { return await c.query(sql, params); } finally { await c.query("rollback"); } };
const denied = async (name, sql) => { let d = false; try { await ro(sql); } catch { d = true; } check("denied: " + name, d); };

const me = (await ro("select current_user u, current_setting('default_transaction_read_only') ro, (select rolsuper or rolbypassrls from pg_roles where rolname=current_user) priv, version() v")).rows[0];
check("login is dp_preview_ro", /^dp_preview_ro/.test(me.u), me.u);
check("read-only by default", me.ro === "on");
check("no superuser/bypassrls", me.priv === false);
check("PG17", /PostgreSQL 17/.test(me.v), me.v.slice(0, 30));
// positive: each of the seven wrappers answers
for (const [fn, arg] of [["dp_catalog", { limit: 3 }], ["dp_price_history", { product_id: "0", limit: 1 }], ["dp_offers_public_page", { limit: 3 }], ["dp_offers_public_facets", {}],
  ["dp_fit_candidates", { min_orders: 100 }], ["dp_fit_decisions_list", {}], ["dp_active_campaign", {}]]) {
  const r = (await ro(`select dp_preview.${fn}($1::jsonb) r`, [JSON.stringify(arg)])).rows[0].r;
  const text = JSON.stringify(r);
  check("positive: " + fn + " answers (null is a valid answer when there is nothing to show)", r !== undefined);
  check("no commission/revenue/private fields in " + fn, !/commission|revenue|link_detail|search_fields|detail_fields|"note"|email|user_id|run_id/i.test(text));
}
// negative: tables, public functions, writes, DDL, role switching, other schemas
await denied("select public.dp_products", "select 1 from public.dp_products limit 1");
await denied("select public.dp_provider_offers", "select 1 from public.dp_provider_offers limit 1");
await denied("select commission column", "select commission_percent from public.dp_provider_offers limit 1");
await denied("select click events", "select 1 from public.dp_click_events limit 1");
await denied("select provider reports", "select 1 from public.dp_provider_reports limit 1");
await denied("auth.users", "select 1 from auth.users limit 1");
await denied("public.dp_catalog direct", "select public.dp_catalog('{}'::jsonb)");
await denied("write function", "select public.dp_offer_upsert('{}'::jsonb)");
await denied("insert", "insert into public.dp_products(source,product_id,title) values ('x','y','z')");
await denied("update", "update public.dp_products set price = 1");
await denied("create table", "create table public.dp_probe(a int)");
await denied("create in dp_preview", "create table dp_preview.dp_probe(a int)");
await denied("set role service_role", "set role service_role");
// read-write transaction still has no write privilege
await c.query("begin read write"); let w = false; try { await c.query("update public.dp_products set price = 1"); } catch { w = true; } await c.query("rollback"); check("denied: update inside a read-write transaction", w);
// exactly the expected EXECUTE inventory
const inv = (await ro("select n.nspname||'.'||p.proname n from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname not in ('pg_catalog','information_schema') and has_function_privilege(current_user, p.oid, 'execute') and p.prorettype <> 'trigger'::regtype order by 1")).rows.map((x) => x.n);
const extra = inv.filter((n) => !/^dp_preview\.(dp_catalog|dp_price_history|dp_offers_public_page|dp_offers_public_facets|dp_fit_candidates|dp_fit_decisions_list|dp_active_campaign|strip|pick|args)$/.test(n) && !/^(extensions|pg_catalog|pg_toast)\./.test(n));
check("EXECUTE inventory is exactly the dp_preview wrappers", extra.length === 0, extra.slice(0, 5).join(","));
const tbl = (await ro("select count(*)::int c from information_schema.role_table_grants where grantee = current_user")).rows[0].c;
check("no table privileges at all", tbl === 0, String(tbl));
// pooler: two sequential connections must work (transaction mode)
const c2 = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: true } }); await c2.connect(); await c2.query("select 1"); await c2.end(); check("pooler: second connection", true);
await c.end();
const bad = results.filter((r) => !r.ok);
for (const r of results) console.log((r.ok ? "PASS " : "FAIL ") + r.name + (r.detail && !r.ok ? " :: " + r.detail : ""));
console.log(bad.length ? `LIVE ROLE CHECK FAILED (${bad.length})` : `LIVE ROLE CHECK PASSED (${results.length} checks)`);
process.exit(bad.length ? 1 : 0);
