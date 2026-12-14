import "server-only";
// Demo data layer: an in-process Postgres (pglite) built from the repo's own migrations and
// filled with synthetic rows. No network, no Supabase, no secrets, nothing persisted.
// Writes (clicks, views, admin) only touch this ephemeral database.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { DEMO_OFFERS, DEMO_PRODUCTS, productInsertSql } from "./seed.ts";

type Db = { query: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>; exec: (sql: string) => Promise<unknown> };
const g = globalThis as unknown as { __dpDemoDb?: Promise<Db> };

async function build(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite() as unknown as Db;
  await db.exec("create role anon; create role authenticated; create role service_role;");
  const dir = join(process.cwd(), "supabase", "migrations");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  // Demo images are same-site paths (/demo/*.svg); the production https-only constraint is relaxed in this in-memory copy only.
  await db.exec("alter table dp_products drop constraint dp_products_image_check");
  await db.exec("alter table dp_provider_offers drop constraint dp_provider_offers_check1");
  for (const x of DEMO_PRODUCTS) { const q = productInsertSql(x); await db.query(q.text, q.values); }
  // One product with a short stored price history so the history chart has something real-shaped to draw.
  const hid = DEMO_PRODUCTS[0].id;
  await db.query(`insert into dp_price_snapshots (product_id, observed_at, method, sku_id, price_field, price, currency) values
    ($1, now() - interval '6 days','search','', 'target_sale_price', 99.9,'ILS'), ($1, now() - interval '3 days','detail','', 'target_sale_price', 94.5,'ILS'),
    ($1, now() - interval '1 hour','detail','', 'target_sale_price', $2,'ILS')`, [hid, DEMO_PRODUCTS[0].price]);
  const items = DEMO_OFFERS.map((o) => ({ ...o, affiliate_url: "https://example.invalid/demo-offer/" + o.external_id, image_url: null, observed_at: new Date().toISOString() }));
  await db.query("select public.dp_offer_upsert($1::jsonb)", [JSON.stringify({ provider: "ksp", data_source: "paste", items })]);
  await db.query("select public.dp_offer_set_status($1::jsonb)", [JSON.stringify({ provider: "ksp", ids: DEMO_OFFERS.map((o) => o.external_id), status: "published" })]);
  return db;
}

export function demoDb(): Promise<Db> {
  return (g.__dpDemoDb ??= build().catch((e) => { g.__dpDemoDb = undefined; throw e; }));
}

let fitReady: Promise<void> | null = null;
export async function demoRpc(fn: string, args: Record<string, unknown>): Promise<unknown> {
  const db = await demoDb();
  if (!fitReady && fn !== "dp_fit_sync") {
    // Build FIT matches once from the synthetic catalog (no provider calls).
    fitReady = (async () => { const { syncFitMatches } = await import("../fit/server.ts"); await syncFitMatches({ allowShrink: true }); })().catch(() => undefined);
    await fitReady;
  }
  const r = await db.query(`select public.${fn}($1::jsonb) as r`, [JSON.stringify(args ?? {})]);
  return r.rows[0]?.r ?? null;
}
