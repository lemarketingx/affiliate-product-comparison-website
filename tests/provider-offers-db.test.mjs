// The provider-offers migration runs in pglite after every earlier migration (the real order).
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
const link = (uin) => `https://ksp.co.il/appkey/22461/item/${uin}`;
const hoursAgo = (h) => new Date(Date.now() - h * 3600_000).toISOString();
const item = (uin, over = {}) => ({ external_id: String(uin), name: "Xiaomi Robot Vacuum 6 Max", brand: "Xiaomi", price: 4679, list_price: 4999,
  commission_percent: 3.72, commission_amount: 174.06, affiliate_url: link(uin), observed_at: hoursAgo(1), verified_at: hoursAgo(1), ...over });

test("offers are drafts, a missing field never overwrites, publishing needs a verified price", async () => {
  const { db, rpc } = await freshDb();
  assert.deepEqual(await rpc("dp_offer_upsert", { provider: "ksp", data_source: "paste", items: [item(511966), item(403356, { price: null, list_price: null, verified_at: null, observed_at: null })] }), { inserted: 2, updated: 0 });
  let rows = (await db.query("select external_id, status, price, list_price, commission_amount from dp_provider_offers order by external_id")).rows;
  assert.deepEqual(rows.map((r) => r.status), ["draft", "draft"]);

  // Re-import without commission and without a price: stored values stay.
  await rpc("dp_offer_upsert", { provider: "ksp", data_source: "csv", items: [{ ...item(511966), price: null, list_price: null, commission_amount: null, name: "Xiaomi 6 Max" }] });
  rows = (await db.query("select name, price, list_price, commission_amount from dp_provider_offers where external_id='511966'")).rows;
  assert.deepEqual([rows[0].name, Number(rows[0].price), Number(rows[0].list_price), Number(rows[0].commission_amount)], ["Xiaomi 6 Max", 4679, 4999, 174.06]);

  const pub = await rpc("dp_offer_set_status", { provider: "ksp", ids: ["511966", "403356"], status: "published" });
  assert.deepEqual(pub, { changed: 1, requested: 2 }, "403356 has no verified price and stays a draft");

  const shown = await rpc("dp_offers_public", {});
  assert.equal(shown.length, 1);
  assert.equal(shown[0].external_id, "511966");
  assert.equal("commission_amount" in shown[0] || "commission_percent" in shown[0], false, "commission never reaches the public reader");

  const s = await rpc("dp_offer_summary", { max_age_hours: 72 });
  assert.deepEqual([s.providers[0].published, s.providers[0].draft, s.providers[0].needs_price_check], [1, 1, 1]);
  assert.ok(s.recent.length >= 3);
});

test("clicks only for published offers, tagged by provider; AliExpress clicks unchanged", async () => {
  const { db, rpc } = await freshDb();
  await rpc("dp_offer_upsert", { provider: "ksp", data_source: "manual", items: [item(5555)] });
  await assert.rejects(rpc("dp_record_offer_click", { provider: "ksp", external_id: "5555", source: "catalog", page: "/go/ksp" }), /OFFER_NOT_FOUND/);
  await rpc("dp_offer_set_status", { provider: "ksp", ids: ["5555"], status: "published" });
  await rpc("dp_record_offer_click", { provider: "ksp", external_id: "5555", source: "catalog", page: "/go/ksp" });
  await rpc("dp_record_click", { product_id: "1005000000000001", source: "catalog", page: "/go" });
  const rows = (await db.query("select product_id, provider from dp_click_events order by id")).rows;
  assert.deepEqual(rows.map((r) => r.provider), ["ksp", "aliexpress"]);
  assert.deepEqual((await rpc("dp_offer_summary", {})).clicks_30d, { ksp: 1, aliexpress: 1 });
});

test("the database rejects bad input even if the app does not", async () => {
  const { rpc } = await freshDb();
  for (const bad of [item(1001, { affiliate_url: "https://evil.com/x" }), item("abc"), item(1002, { price: -1 }), item(1003, { list_price: 10 }), item(12)]) {
    await assert.rejects(rpc("dp_offer_upsert", { provider: "ksp", data_source: "csv", items: [bad] }), undefined, JSON.stringify(bad).slice(0, 80));
  }
  await assert.rejects(rpc("dp_offer_upsert", { provider: "aliexpress", data_source: "csv", items: [item(1004)] }), /INVALID_PROVIDER/);
  await assert.rejects(rpc("dp_offer_set_status", { provider: "ksp", ids: ["1001"], status: "deleted" }), /INVALID_STATUS/);
});

test("AliExpress catalog table and readers are untouched by the migration", async () => {
  const { db } = await freshDb();
  const check = (await db.query("select pg_get_constraintdef(oid) d from pg_constraint where conrelid='public.dp_products'::regclass and contype='c' and pg_get_constraintdef(oid) like '%source%'")).rows;
  assert.ok(check.some((c) => c.d.includes("aliexpress")), "dp_products still only accepts aliexpress");
  const cols = (await db.query("select column_name from information_schema.columns where table_name='dp_products'")).rows.map((r) => r.column_name);
  assert.ok(!cols.includes("provider"));
});

test("publishing needs a stored price; an old check no longer hides a published offer (owner decision 2026-12-03)", async () => {
  const { rpc } = await freshDb();
  await rpc("dp_offer_upsert", { provider: "ksp", data_source: "paste", items: [item(1001), item(1002, { verified_at: hoursAgo(100) }), item(1003, { verified_at: null }), item(1004, { price: null, list_price: null, verified_at: null })] });
  assert.deepEqual(await rpc("dp_offer_set_status", { provider: "ksp", ids: ["1001", "1002", "1003", "1004"], status: "published", max_age_hours: 72 }), { changed: 3, requested: 4 }, "1004 has no price and is refused");
  const pub = await rpc("dp_offers_public", { max_age_hours: 5 });
  assert.deepEqual(pub.map((o) => o.external_id).sort(), ["1001", "1002", "1003"]);
  assert.ok(pub.every((o) => !("commission_amount" in o) && !("commission_percent" in o)), "commission never public");
  assert.equal((await rpc("dp_offer_summary", { max_age_hours: 5 })).providers[0].verification_expired, 1, "admin still sees which checks are old");
  await rpc("dp_offer_set_status", { provider: "ksp", ids: ["1002"], status: "disabled" });
  assert.deepEqual((await rpc("dp_offers_public", {})).map((o) => o.external_id).sort(), ["1001", "1003"], "disabled offers are hidden");
});

test("the stored link must be exactly the affiliate link of the same UIN", async () => {
  const { rpc } = await freshDb();
  for (const url of ["https://ksp.co.il/appkey/22461/item/9999", "https://ksp.co.il/appkey/11111/item/1001", "https://www.ksp.co.il/appkey/22461/item/1001", "https://ksp.co.il/appkey/22461/item/1001?x=1"]) {
    await assert.rejects(rpc("dp_offer_upsert", { provider: "ksp", data_source: "csv", items: [item(1001, { affiliate_url: url })] }), undefined, url);
  }
  assert.deepEqual(await rpc("dp_offer_upsert", { provider: "ksp", data_source: "csv", items: [item(1001)] }), { inserted: 1, updated: 0 });
});

test("bulk price update changes only prices of existing offers and reports unknown UINs", async () => {
  const { db, rpc } = await freshDb();
  await rpc("dp_offer_upsert", { provider: "ksp", data_source: "paste", items: [item(1001)] });
  const r = await rpc("dp_offer_update_prices", { provider: "ksp", items: [
    { external_id: "1001", price: 4499, list_price: 4999, observed_at: hoursAgo(0), verified_at: hoursAgo(0) },
    { external_id: "7777", price: 10, list_price: null, observed_at: hoursAgo(0), verified_at: null }] });
  assert.deepEqual(r, { updated: 1, not_found: ["7777"] });
  const row = (await db.query("select name, price, list_price, commission_amount, status from dp_provider_offers where external_id='1001'")).rows[0];
  assert.deepEqual([row.name, Number(row.price), Number(row.list_price), Number(row.commission_amount), row.status], ["Xiaomi Robot Vacuum 6 Max", 4499, 4999, 174.06, "draft"]);
  assert.equal((await db.query("select count(*)::int n from dp_provider_offers")).rows[0].n, 1, "unknown UIN was not created");
});

test("order reports upsert by order id and feed the verified revenue summary", async () => {
  const { rpc } = await freshDb();
  await rpc("dp_report_upsert", { provider: "ksp", items: [
    { order_id: "A1", ordered_at: hoursAgo(30), status: "pending", commission: 45.3, order_amount: 2479 },
    { order_id: "A2", ordered_at: hoursAgo(20), status: "paid", commission: 10, order_amount: 300 },
    { order_id: "A3", ordered_at: hoursAgo(10), status: "canceled", commission: 5, order_amount: 100 }] });
  assert.deepEqual(await rpc("dp_report_upsert", { provider: "ksp", items: [{ order_id: "A1", status: "paid" }] }), { inserted: 0, updated: 1 });
  const rev = (await rpc("dp_offer_summary", {})).revenue[0];
  assert.deepEqual([rev.orders, rev.pending_orders, rev.paid_orders, rev.canceled_orders, Number(rev.commission_paid), Number(rev.commission_pending), Number(rev.commission_canceled)], [3, 0, 2, 1, 55.3, 0, 5]);
  await assert.rejects(rpc("dp_report_upsert", { provider: "ksp", items: [{ order_id: "B1", status: "refunded" }] }));
});

test("provider tables grant nothing to anon or authenticated", async () => {
  const { db } = await freshDb();
  for (const t of ["dp_provider_offers", "dp_offer_log", "dp_provider_reports"])
    for (const role of ["anon", "authenticated"])
      assert.equal((await db.query(`select has_table_privilege('${role}', 'public.${t}', 'select') ok`)).rows[0].ok, false, role + " " + t);
});

test("public pages and exact UIN lookup go beyond the former 200-product limit", async () => {
  const { db, rpc } = await freshDb();
  const items = Array.from({length:220},(_,i)=>item(3000+i,{category:"בית חכם"}));
  await rpc("dp_offer_upsert",{provider:"ksp",data_source:"csv",items});
  await rpc("dp_offer_set_status",{provider:"ksp",status:"published",ids:items.map(x=>x.external_id)});
  const first=await rpc("dp_offers_public_page",{limit:48,offset:0});
  const last=await rpc("dp_offers_public_page",{limit:48,offset:200});
  assert.equal(first.total,220); assert.equal(first.items.length,48); assert.equal(last.items.length,20);
  assert.equal(last.items[19].external_id,"3219");
  assert.equal((await rpc("dp_offers_public_page",{external_id:"3219",limit:1})).items[0].external_id,"3219");
  assert.equal((await rpc("dp_offers_public_page",{q:"3219",category:"בית חכם"})).total,1);
  assert.equal((await rpc("dp_offers_public_page",{category:"Other"})).total,0);
  assert.equal("commission_amount" in first.items[0],false);
  const admin=await rpc("dp_offers_admin_page",{limit:100,offset:200,status:"published"});
  assert.equal(admin.total,220); assert.equal(admin.items.length,20);
  assert.equal((await rpc("dp_offers_admin_page",{q:"3219"})).total,1);
  for(const role of ["anon","authenticated"]) for(const fn of ["dp_offers_public_page","dp_offers_admin_page","dp_offer_publish_eligible","dp_offers_public_facets","dp_offer_catalog_health"])
    assert.equal((await db.query("select has_function_privilege($1,$2,'execute') ok",[role,"public."+fn+"(jsonb)"])).rows[0].ok,false);
});

// Owner decision 2026-12-03: the stored KSP price is always shown with its update time; it is never
// presented as verified, and an offer whose price was not refreshed for pause_days leaves the storefront.
test("a stored KSP price remains visible without claiming verification when it is not refreshed", async () => {
  const {rpc}=await freshDb();
  await rpc("dp_offer_upsert",{provider:"ksp",data_source:"csv",items:[
    item(1001,{verified_at:null,category:"בית חכם",image_url:"https://ksp.co.il/images/1001.jpg"}),
    item(1002,{verified_at:null,category:"בית חכם",image_url:null})
  ]});
  assert.equal((await rpc("dp_offers_public_page",{})).total,0,"drafts are never public");
  const batch=await rpc("dp_offer_publish_eligible",{provider:"ksp"});
  assert.equal(batch.published,1); assert.equal(batch.held.no_image,1,"no image: held as draft");
  const shown=await rpc("dp_offers_public_page",{external_id:"1001"});
  assert.equal(shown.total,1);
  assert.equal(Number(shown.items[0].price),4679); assert.equal(Number(shown.items[0].list_price),4999,"the provider's own previous price"); assert.equal(shown.items[0].verified_at,null,"never claims verification");
  assert.equal("commission_amount" in shown.items[0],false);
  await rpc("dp_offer_update_prices",{provider:"ksp",items:[{external_id:"1001",price:4679,observed_at:new Date(Date.now()-15*86400_000).toISOString(),verified_at:null}]});
  const stale = await rpc("dp_offers_public_page",{external_id:"1001",pause_days:14});
  assert.equal(stale.total,1,"a published KSP offer remains visible after the former 14-day cutoff");
  assert.equal(Number(stale.items[0].price),4679,"the last stored price remains visible");
  assert.equal(stale.items[0].verified_at,null,"an older stored price still does not claim verification");
  await rpc("dp_offer_update_prices",{provider:"ksp",items:[{external_id:"1001",price:4599,observed_at:hoursAgo(1),verified_at:null}]});
  assert.equal(Number((await rpc("dp_offers_public_page",{})).items[0].price),4599,"a fresh price updates the visible offer");
  await rpc("dp_record_offer_click",{provider:"ksp",external_id:"1001",source:"catalog",page:"/go/ksp"});
  await rpc("dp_offer_set_status",{provider:"ksp",status:"disabled",ids:["1001"]});
  assert.equal((await rpc("dp_offers_public_page",{})).total,0);
  assert.equal((await rpc("dp_offer_publish_eligible",{provider:"ksp"})).published,0,"a disabled offer is never re-published");
});

test("browse views put the preferred (technology) categories first; search, category and price sorts are unchanged", async () => {
  const { rpc } = await freshDb();
  // Toys have the larger discounts and lower ids, so without a preference they lead every view.
  const items = [
    item(4001, { name: "LEGO set", brand: "LEGO", category: "צעצועים", price: 100, list_price: 200 }),
    item(4002, { name: "LEGO train", brand: "LEGO", category: "צעצועים", price: 100, list_price: 190 }),
    item(4003, { name: "Xiaomi phone", brand: "Xiaomi", category: "מחשבים וסלולר", price: 900, list_price: 1000 }),
    item(4004, { name: "Sony speaker", brand: "Sony", category: "סאונד", price: 300, list_price: 400 }),
  ];
  await rpc("dp_offer_upsert", { provider: "ksp", data_source: "csv", items });
  await rpc("dp_offer_set_status", { provider: "ksp", status: "published", ids: items.map((x) => x.external_id) });
  const ids = async (args) => (await rpc("dp_offers_public_page", args)).items.map((o) => o.external_id);
  const prefer = ["tech", "audio", "tv"];

  assert.deepEqual(await ids({ sort: "discount" }), ["4001", "4002", "4004", "4003"], "no preference: unchanged");
  assert.deepEqual(await ids({ sort: "discount", prefer }), ["4004", "4003", "4001", "4002"], "tech first, by discount inside");
  assert.deepEqual(await ids({ sale: true, sort: "discount", prefer, limit: 2 }), ["4004", "4003"], "home hot deals");
  assert.deepEqual((await ids({ prefer })).slice(0, 2).sort(), ["4003", "4004"], "relevance browse");
  assert.deepEqual(await ids({ sort: "price_asc", prefer }), ["4001", "4002", "4004", "4003"], "a price sort is the visitor's choice");
  assert.deepEqual(await ids({ q: "LEGO", prefer }), ["4001", "4002"], "search results are not reordered by category");
  assert.deepEqual(await ids({ tc: "kids", prefer }), ["4001", "4002"], "a chosen category is not affected");
  assert.equal((await rpc("dp_offers_public_page", { prefer })).total, 4, "the preference never hides products");
});
