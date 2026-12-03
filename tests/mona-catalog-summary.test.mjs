// MONA catalog summary (20261203160000): counts by provider and status only, read-only role,
// no row data. Runs the real migrations in pglite.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

async function freshDb() {
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role; create role mona_dealpilot_ro;");
  const dir = new URL("../supabase/migrations/", import.meta.url);
  for (const f of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) await db.exec(await readFile(new URL(f, dir), "utf8"));
  return db;
}
const daysAgo = (d) => new Date(Date.now() - d * 86400_000).toISOString();

async function seed(db) {
  const ali = (id, status) => db.query(`insert into public.dp_products (product_id, title, title_language, category_slug, category_label, status,
      image, product_url, affiliate_url) values ($1, 'מוצר סינתטי', 'he', 'audio', 'אודיו', $2,
      'https://img.example/x.jpg', 'https://example.com/p', 'https://s.click.example/x')`, [id, status]);
  await ali("10001", "published"); await ali("10002", "published"); await ali("10003", "rejected");
  const ksp = (uin, status, price, observedDays) => db.query(`insert into public.dp_provider_offers
      (provider, external_id, name, category, price, affiliate_url, image_url, observed_at, status, data_source)
      values ('ksp', $1, 'מוצר סינתטי KSP', 'מחשבים וסלולר', $2, 'https://ksp.co.il/appkey/22461/item/' || $1, 'https://img.ksp.co.il/item/' || $1 || '/b_1.jpg', $3, $4, 'paste')`,
    [uin, price, daysAgo(observedDays), status]);
  await ksp("5001", "published", 100, 1);   // visible
  await ksp("5002", "published", 100, 20);  // published but paused (price older than 14 days)
  await ksp("5003", "draft", 100, 1);
  await ksp("5004", "disabled", 100, 1);
}

test("counts by provider and status, storefront visibility for KSP only", async () => {
  const db = await freshDb();
  await seed(db);
  await db.exec("set role mona_dealpilot_ro");
  const rows = (await db.query("select provider, status, products::int, visible_on_storefront::int as visible from mona_private.dealpilot_catalog_summary()")).rows;
  const by = Object.fromEntries(rows.map((r) => [`${r.provider}/${r.status}`, r]));
  assert.equal(by["aliexpress/published"].products, 2);
  assert.equal(by["aliexpress/rejected"].products, 1);
  assert.equal(by["aliexpress/published"].visible, null, "AliExpress visibility is not claimed");
  assert.equal(by["ksp/published"].products, 2);
  assert.equal(by["ksp/published"].visible, 1, "a price older than 14 days is paused");
  assert.equal(by["ksp/draft"].visible, 0);
  assert.equal(by["ksp/disabled"].products, 1);
  const wider = (await db.query("select visible_on_storefront::int v from mona_private.dealpilot_catalog_summary(30) where provider = 'ksp' and status = 'published'")).rows[0].v;
  assert.equal(wider, 2, "pause window is a parameter");
});

test("only aggregate columns are returned", async () => {
  const db = await freshDb();
  await seed(db);
  const res = await db.query("select * from mona_private.dealpilot_catalog_summary()");
  assert.deepEqual(res.fields.map((f) => f.name).sort(), ["measured_at", "products", "provider", "status", "visible_on_storefront"]);
});

test("reporting role cannot read raw rows; public roles cannot call the function", async () => {
  const db = await freshDb();
  await seed(db);
  const denied = async (role, sql) => {
    await db.exec(`reset role; set role ${role}`);
    try { await db.query(sql); return false; } catch (e) { return /permission denied/.test(e.message); } finally { await db.exec("reset role"); }
  };
  assert.ok(await denied("mona_dealpilot_ro", "select * from public.dp_provider_offers"));
  assert.ok(await denied("mona_dealpilot_ro", "select * from public.dp_products"));
  for (const role of ["anon", "authenticated"]) {
    assert.ok(await denied(role, "select * from mona_private.dealpilot_catalog_summary()"), `${role} must be denied`);
  }
});

test("migration is safe when the reporting role does not exist", async () => {
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role;");
  const dir = new URL("../supabase/migrations/", import.meta.url);
  for (const f of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) await db.exec(await readFile(new URL(f, dir), "utf8"));
  const n = (await db.query("select count(*)::int n from mona_private.dealpilot_catalog_summary()")).rows[0].n;
  assert.equal(n, 0);
});
