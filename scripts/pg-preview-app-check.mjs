// Connects AS dp_preview_ro (real login, like the site does) and runs the app's exact statements:
// begin read only; select dp_preview.<fn>($1::jsonb); commit. Scratch databases only (never production).
// Usage: PGHOST=127.0.0.1 PGPORT=5499 PREVIEW_DB=tachles_preview_role_check node scripts/pg-preview-app-check.mjs
import pg from "pg";
const c = new pg.Client({ host: process.env.PGHOST, port: Number(process.env.PGPORT), user: "dp_preview_ro", database: process.env.PREVIEW_DB });
await c.connect();
const fail = (m) => { console.error("APP PATH CHECK FAILED:", m); process.exit(1); };
await c.query("begin read only");
const r = await c.query("select dp_preview.dp_catalog($1::jsonb) as r", ['{"limit":5}']);
await c.query("commit");
if (/commission/.test(JSON.stringify(r.rows[0].r))) fail("commission in catalog output");
for (const [sql, label] of [
  ["select * from public.dp_products", "table read"],
  ["select public.dp_catalog('{}'::jsonb)", "public function"],
  ["insert into public.dp_products(source,product_id,title) values ('x','y','z')", "insert"],
  ["select dp_preview.dp_offer_set_status('{}'::jsonb)", "unknown wrapper"],
]) {
  await c.query("begin read only");
  let denied = false;
  try { await c.query(sql); } catch { denied = true; }
  await c.query("rollback");
  if (!denied) fail(label + " was allowed");
}
// a read-write transaction must not give write power either (no privilege), even if the session default is overridden
await c.query("begin read write");
let denied = false;
try { await c.query("update public.dp_products set price = 1"); } catch { denied = true; }
await c.query("rollback");
if (!denied) fail("update allowed in read write transaction");
await c.end();
console.log("APP PATH CHECK OK (login as dp_preview_ro; read-only transaction; positive and negative cases)");
