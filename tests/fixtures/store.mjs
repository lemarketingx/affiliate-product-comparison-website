// Explicit Node preload for the isolated catalog-store e2e server (port 3105) only.
// It answers the Supabase PostgREST RPC endpoint (`POST /rest/v1/rpc/<fn>`) from an
// in-process pglite database loaded with the REAL migration, so the server code
// (supabase-js client, { p } argument contract, jobs, reads) runs unmodified.
// Never imported by application code. TEST FIXTURE data only.
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const HOST = "https://fixture-only.supabase.co";
if (
  process.env.NEXTAUTH_URL !== "http://127.0.0.1:3105" ||
  process.env.DEALPILOT_SUPABASE_URL !== HOST ||
  process.env.DEALPILOT_SUPABASE_SERVICE_ROLE_KEY !== "fixture-only-never-real"
) {
  throw new Error("Store fixture requires the isolated local test server and fake credentials");
}

const db = new PGlite();
await db.exec("create role anon; create role authenticated; create role service_role;");
// Every migration, in order — exactly what the real project receives.
const dir = new URL("../../supabase/migrations/", import.meta.url);
for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) await db.exec(readFileSync(new URL(f, dir), "utf8"));
// TACHLES FIT: third-party robot-vacuum parts, rejected from the public catalog only for the brand
// rule (as in production). FIT may show them with their match level; the catalog never does.
{
  const fit = [
    ["1005000000901", "TEST FIXTURE חלקי חילוף לשואב אבק רובוטי Dreame L10s Ultra - מברשת צדית ראשית, מסנן HEPA, מטלית, שקית אבק", 2242, 54.9, 1],
    ["1005000000902", "TEST FIXTURE מסנן HEPA להחלפה עבור Dreame L10s Ultra / L10 Ultra, 4 יחידות", 640, 29.5, 2],
    ["1005000000903", "TEST FIXTURE שקיות אבק תואמות ל-Dreame L10s Ultra / L10 Ultra, 6 יחידות", 410, 34.2, 50],
    ["1005000000904", "TEST FIXTURE תואם לרובוט שואב אבק Roborock S8 S8 Pro Ultra S8+ מברשת ראשית מברשת צד מסננת HEPA מטליות שקיות אבק", 1800, 61.3, 3],
    ["1005000000905", "TEST FIXTURE מגבות למטלית Roborock S8 Pro Ultra, 4 יחידות להחלפה", 950, 22.9, 1],
    ["1005000000906", "TEST FIXTURE Xiaomi main brush B106GL-ZX מברשת ראשית להחלפה", 320, 41.0, 1],
    ["1005000000907", "TEST FIXTURE מברשת ראשית להחלפה Roborock S7 MaxV Ultra", 700, 27.4, 1],
    ["1005000000908", "TEST FIXTURE שואב אבק רובוטי Dreame L10s Ultra 7000Pa ניווט בלייזר עם מגב", 5000, 1999, 1],
  ];
  for (const [id, title, orders, price, hours] of fit)
    await db.query(`insert into dp_products (product_id, title, title_language, category_slug, category_label, image, images, product_url, affiliate_url,
        orders, status, reject_reasons, price, currency, price_field, price_method, price_observed_at, price_check_at, first_seen_at, last_seen_at)
      values ($1, $2, 'he', 'home', 'בית', 'https://ae01.alicdn.com/kf/dealpilot-fixture-fit-' || $1 || '.jpg', '[]',
        'https://www.aliexpress.com/item/' || $1 || '.html', 'https://s.click.aliexpress.com/e/TEST_FIT_' || $1, $3, 'rejected', '{brand}',
        $4, 'ILS', 'target_sale_price', 'search', now() - make_interval(hours => $5::int), now() - make_interval(hours => $5::int), now() - interval '3 days', now())`,
      [id, title, orders, price, hours]);
}

// One published product whose last price is 5 days old: it must never be shown as current.
await db.exec(`insert into dp_products (product_id, title, title_language, brand, shop_name, category_slug, category_label,
  image, images, product_url, affiliate_url, orders, status, first_seen_at, first_published_at, last_seen_at,
  price, currency, price_field, price_method, price_observed_at, price_check_at)
  values ('1005000000777', 'TEST FIXTURE — Baseus מטען ישן עם מחיר לא עדכני', 'he', 'Baseus', 'Baseus Store', 'tech', 'טכנולוגיה וטעינה',
  'https://ae01.alicdn.com/kf/dealpilot-fixture-stale.jpg', '["https://ae01.alicdn.com/kf/dealpilot-fixture-stale.jpg"]',
  'https://www.aliexpress.com/item/1005000000777.html', 'https://s.click.aliexpress.com/e/TEST_STALE_777', 90000, 'published',
  now() - interval '6 days', now() - interval '6 days', now() - interval '5 days',
  77.70, 'ILS', 'target_sale_price', 'search', now() - interval '5 days', null)`);

// One published product with a current ILS price and stored observations: the product page
// charts only the same currency and variant (the USD row and the other SKU are not drawn).
await db.exec(`insert into dp_products (product_id, title, title_language, brand, shop_name, category_slug, category_label,
  image, images, product_url, affiliate_url, orders, status, first_seen_at, first_published_at, last_seen_at,
  price, currency, price_field, price_method, sku_id, price_observed_at, price_check_at)
  values ('1005000000888', 'TEST FIXTURE — Baseus מטען עם היסטוריית מחיר EAN: 5901234123457', 'he', 'Baseus', 'Baseus Store', 'tech', 'טכנולוגיה וטעינה',
  'https://ae01.alicdn.com/kf/dealpilot-fixture-history.jpg', '["https://ae01.alicdn.com/kf/dealpilot-fixture-history.jpg"]',
  'https://www.aliexpress.com/item/1005000000888.html', 'https://s.click.aliexpress.com/e/TEST_HISTORY_888', 600, 'published',
  now() - interval '6 days', now() - interval '6 days', now() - interval '1 hour',
  48.90, 'ILS', 'target_sale_price', 'search', 'sku-a', now() - interval '1 hour', null);
insert into dp_price_snapshots (product_id, observed_at, method, sku_id, price_field, price, currency) values
  ('1005000000888', now() - interval '5 days', 'search', 'sku-a', 'target_sale_price', 52.40, 'ILS'),
  ('1005000000888', now() - interval '3 days', 'detail', 'sku-a', 'target_sale_price', 45.10, 'ILS'),
  ('1005000000888', now() - interval '2 days', 'detail', 'sku-a', 'sale_price', 12.30, 'USD'),
  ('1005000000888', now() - interval '2 days', 'detail', 'sku-b', 'target_sale_price', 99.00, 'ILS'),
  ('1005000000888', now() - interval '1 hour', 'detail', 'sku-a', 'target_sale_price', 48.90, 'ILS')`);

// Isolated public catalog preview: one published KSP item and one draft that must not leak.
for (const [id, name] of [["79221", "מטען Baseus לבדיקת חיפוש ישראל EAN: 5901234123457"], ["79222", "מטען Baseus טיוטה לבדיקה"]]) {
  await db.query("select public.dp_offer_upsert($1::jsonb)", [JSON.stringify({ provider: "ksp", data_source: "paste", items: [{
    external_id: id, name, category: "מחשבים וסלולר", price: 129, commission_percent: 3,
    affiliate_url: "https://ksp.co.il/appkey/22461/item/" + id, image_url: id === "79221" ? "https://img.ksp.co.il/item/" + id + "/b_1.jpg" : null,
    observed_at: new Date().toISOString(),
  }] })]);
}
await db.query("select public.dp_offer_set_status($1::jsonb)", [JSON.stringify({ provider: "ksp", ids: ["79221"], status: "published" })]);

// One guide listing present and two absent, so the guide must handle both states.
await db.exec(`insert into dp_products (product_id,title,title_language,brand,shop_name,category_slug,category_label,image,images,product_url,affiliate_url,orders,status,first_seen_at,first_published_at,last_seen_at,price,currency,price_field,price_method,price_observed_at)
  values ('1005007867161940','TEST FIXTURE — 70mai M310 Plus 2K מצלמת דרך 1440P','he','70mai','70mai Official Store','car','מותגים לרכב','https://ae01.alicdn.com/kf/fixture-70mai.jpg','[]',
  'https://www.aliexpress.com/item/1005007867161940.html','https://s.click.aliexpress.com/e/TEST_70MAI',850,'published',now(),now(),now(),112.71,'ILS','target_sale_price','search',now());`);

const previous = globalThis.fetch;
globalThis.fetch = async function (input, init) {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.startsWith(HOST + "/")) return previous(input, init);
  const m = /^\/rest\/v1\/rpc\/(dp_[a-z_]+)$/.exec(new URL(url).pathname);
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  if (!m || (init?.method ?? "GET") !== "POST" || headers.get("apikey") !== "fixture-only-never-real")
    return Response.json({ code: "PGRST000", message: "fixture: unexpected request" }, { status: 400 });
  const body = JSON.parse(String(init?.body ?? "{}"));
  try {
    const r = await db.query(`select public.${m[1]}($1::jsonb) as r`, [JSON.stringify(body.p ?? {})]);
    return Response.json(r.rows[0].r);
  } catch (e) {
    return Response.json({ code: "P0001", message: String(e.message).slice(0, 200) }, { status: 400 });
  }
};
