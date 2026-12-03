// KSP quality, pharmacy review and click reporting (20261203180000). Runs the real SQL in pglite.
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
const row = (uin, name, over = {}) => ({ external_id: String(uin), name, brand: null, category: "פארם", price: 30, list_price: null,
  commission_percent: 4, commission_amount: 1, affiliate_url: `https://ksp.co.il/appkey/22461/item/${uin}`,
  image_url: `https://ksp.co.il/shop/items/${uin}.jpg`, observed_at: daysAgo(1), verified_at: null, ...over });
const seed = (rpc, items) => rpc("dp_offer_upsert", { provider: "ksp", data_source: "csv", items });

test("pharmacy: branded consumer care is released, medicines and medical products stay held", async () => {
  const { db, rpc } = await freshDb();
  await seed(rpc, [
    row(6001, "Gliss - שמפו לחיזוק שיער יבש - נפח 400 מ''ל"),
    row(6002, "Colgate - משחת שיניים Max White - נפח 75 מ''ל"),
    row(6003, "דאודורנט רול-און לאישה Nivea Pearl & Beauty - נפח 50 מ''ל"),
    row(6004, "Gillette - סכיני גילוח רב פעמיים לגברים - סך הכל 8 סכינים", { category: "פארם" }),
    row(6005, "Always - תחתונים לבריחת שתן Discreet - סך הכל 8 יחידות"),
    row(6006, "Moraz - מסרק כינים Kincomb מפלדת אל חלד"),
    row(6007, "Dr. Fischer - יו-לקטין שמפו טיפולי לעור קרקפת יבש"),
    row(6008, "סירופ לשיעול לילדים - 150 מ''ל"),
    row(6009, "שמפו צמחי ללא מותג - 500 מ''ל"),
    row(6010, "Nivea - ויטמין C טבליות תוסף תזונה"),
  ]);
  const r = await rpc("dp_offer_publish_eligible", {});
  const pub = (await db.query("select external_id from public.dp_provider_offers where status = 'published' order by 1")).rows.map((x) => x.external_id);
  assert.deepEqual(pub, ["6001", "6002", "6003", "6004"], "razors are not lice (סכינים contains כינים)");
  assert.equal(r.held.restricted, 6, "incontinence, lice, treatment, syrup, unbranded and supplements stay held");
  const brands = (await db.query("select external_id, brand from public.dp_provider_offers where external_id in ('6001','6002','6003') order by 1")).rows;
  assert.deepEqual(brands.map((b) => b.brand), ["Gliss", "Colgate", "Nivea"]);
});

test("restricted categories outside pharmacy are unchanged", async () => {
  const { db } = await freshDb();
  const r = async (cat, name) => (await db.query("select public.dp_offer_restricted($1, $2) r", [cat, name])).rows[0].r;
  assert.equal(await r("לבית", "וייפ חד פעמי"), true);
  assert.equal(await r("לבית", "וויסקי 12 שנה"), true);
  assert.equal(await r("פארם", "Nivea - קונדום"), true);
  assert.equal(await r("מחשבים וסלולר", "מטען Anker"), false);
});

test("a name cut off after a number and unit (\"100 מ\") is held as bad_name", async () => {
  const { db, rpc } = await freshDb();
  await seed(rpc, [row(7001, "בקבוק תרמי 600 מ", { category: "קמפינג" }), row(7002, "בקבוק תרמי 600 מ''ל Stanley", { category: "קמפינג" }),
    row(7003, "מנורה צמודת תקרה עגולה 60 ס", { category: "תאורה" })]);
  const res = await rpc("dp_offer_publish_eligible", {});
  assert.equal(res.held.bad_name, 2);
  const pub = (await db.query("select external_id from public.dp_provider_offers where status = 'published'")).rows.map((x) => x.external_id);
  assert.deepEqual(pub, ["7002"]);
});

test("a stale price hides the offer but never deletes it; a fresh price shows it again", async () => {
  const { db, rpc } = await freshDb();
  await seed(rpc, [row(8001, "Gliss - שמפו - נפח 400 מ''ל", { observed_at: daysAgo(30), price: 25 })]);
  await rpc("dp_offer_set_status", { provider: "ksp", ids: ["8001"], status: "published" });
  assert.equal((await rpc("dp_offers_public_page", {})).total, 0, "hidden after 14 days without a price update");
  const kept = (await db.query("select status, price::text, name from public.dp_provider_offers where external_id = '8001'")).rows[0];
  assert.deepEqual(kept, { status: "published", price: "25.00", name: "Gliss - שמפו - נפח 400 מ''ל" }, "row, price and status are kept");
  await seed(rpc, [row(8001, "Gliss - שמפו - נפח 400 מ''ל", { observed_at: daysAgo(0), price: 22 })]);
  assert.equal((await rpc("dp_offers_public_page", {})).total, 1);
});

test("click report: provider, page, category and product; test clicks excluded; category stored at click time", async () => {
  const { db, rpc } = await freshDb();
  await seed(rpc, [row(9001, "Colgate - משחת שיניים - נפח 75 מ''ל"), row(9002, "מטען Anker 65W", { category: "מחשבים וסלולר" })]);
  await rpc("dp_offer_set_status", { provider: "ksp", ids: ["9001", "9002"], status: "published" });
  for (const [id, page] of [["9001", "/go/ksp/israel"], ["9001", "/go/ksp/search"], ["9002", "/go/ksp/israel"]])
    await rpc("dp_record_offer_click", { provider: "ksp", external_id: id, source: "catalog", page });
  await assert.rejects(rpc("dp_record_offer_click", { provider: "ksp", external_id: "1234567", source: "catalog", page: "/go/ksp" }));
  await db.exec("insert into public.dp_click_events (product_id, source, page, provider, is_test) values ('9002', 'other', '/go/ksp', 'ksp', true)");
  const r = await rpc("dp_click_report", { days: 7 });
  assert.equal(r.total, 3);
  assert.deepEqual(r.by_provider, { ksp: 3 });
  assert.deepEqual(r.by_page[0], { page: "/go/ksp/israel", clicks: 2 });
  assert.deepEqual(r.by_category.map((c) => c.category).sort(), ["beauty", "tech"]);
  assert.deepEqual(r.top_products[0], { provider: "ksp", product_id: "9001", name: "Colgate - משחת שיניים - נפח 75 מ''ל", category: "beauty", clicks: 2 });
  assert.equal(r.by_day.length, 1);
});

test("the superseded observed-price column is gone and its backup table is service-role only", async () => {
  const { db } = await freshDb();
  const col = await db.query("select 1 from information_schema.columns where table_name = 'dp_provider_offers' and column_name = 'observed_price_allowed'");
  assert.equal(col.rows.length, 0);
  const grants = (await db.query("select grantee from information_schema.role_table_grants where table_name = 'dp_backup_offer_observed_price'")).rows.map((g) => g.grantee);
  assert.ok(!grants.includes("anon") && !grants.includes("authenticated"));
  for (const fn of ["dp_click_report(jsonb)", "dp_offer_medical(text)"]) {
    const ok = (await db.query("select has_function_privilege('anon', $1, 'execute') a", ["public." + fn])).rows[0].a;
    assert.equal(ok, false, fn);
  }
});
