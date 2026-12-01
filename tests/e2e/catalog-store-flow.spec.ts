import { test, expect, type BrowserContext } from "@playwright/test";
import { encode } from "next-auth/jwt";

// Port 3105: fixture provider + fixture Supabase (pglite running the real
// migration). Exercises the unmodified server code: supabase-js RPC contract,
// cron job, DB-backed storefront, stale-price withholding, clicks and the
// populated admin dashboard. TEST FIXTURE data — not live evidence.
const BASE = "http://127.0.0.1:3105";
const AUTH = { authorization: "Bearer fixture-cron-secret-0123456789abcdef" };
test.describe.configure({ mode: "serial" });

async function asAdmin(context: BrowserContext) {
  const value = await encode({
    secret: process.env.DEALPILOT_QA_SECRET!,
    token: { name: "QA administrator", email: "qa@example.invalid", adminGithubId: "123" },
    maxAge: 600,
  });
  await context.addCookies([{ name: "next-auth.session-token", value, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
}

let firstInserted = 0;
let refreshedId = "";

test("a stored product with a 5-day-old price is listed without a price", async ({ page }) => {
  await page.goto(BASE + "/products/1005000000777");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("מטען Baseus");
  await expect(page.getByText(/ולכן אינו מוצג כעדכני/)).toBeVisible();
  await expect(page.getByRole("region", { name: "מחיר וקנייה" }).locator("strong").first()).toHaveText("אין מחיר עדכני");
  await expect(page.getByText("77.70")).toHaveCount(0);
});

test("product page charts stored prices of the shown variant and currency only", async ({ page }) => {
  await page.goto(BASE + "/products/1005000000888");
  const section = page.getByRole("region", { name: "היסטוריית המחיר שבדקנו" });
  await expect(section).toBeVisible();
  await expect(section.getByText(/3 בדיקות מאז/)).toBeVisible();
  await expect(section.locator(".bl-history-dot")).toHaveCount(3);
  await expect(section.getByRole("img", { name: /3 בדיקות/ })).toBeVisible();
  await section.getByText("כל הבדיקות בטבלה").click();
  await expect(section.getByRole("row")).toHaveCount(4); // header + 3 observations
  await expect(section.getByText("99.00")).toHaveCount(0); // other SKU
  await expect(section.getByText(/\$/)).toHaveCount(0); // USD observation
  // A product whose price is withheld gets no chart.
  await page.goto(BASE + "/products/1005000000777");
  await expect(page.getByRole("region", { name: "היסטוריית המחיר שבדקנו" })).toHaveCount(0);
});

test("product JSON-LD offers a price only when it is current; canonical uses the public origin", async ({ page }) => {
  await page.goto(BASE + "/products/1005000000888");
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent())!);
  const product = ld.find((x: { "@type": string }) => x["@type"] === "Product");
  expect(product.offers).toEqual({ "@type": "Offer", url: expect.stringMatching(/\/products\/1005000000888$/), price: "48.90", priceCurrency: "ILS" });
  expect(product.aggregateRating).toBeUndefined();
  expect(await page.locator('link[rel="canonical"]').getAttribute("href")).not.toContain("127.0.0.1");
  await page.goto(BASE + "/products/1005000000777");
  const stale = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent())!);
  expect(stale.find((x: { "@type": string }) => x["@type"] === "Product").offers).toBeUndefined();
});

// Runs before the import and price jobs below: they re-check product 888 and take it off the storefront.
test("price watch keeps a variant-specific target and RSS result", async ({ page, request }) => {
  await page.goto(BASE + "/products/1005000000888");
  await page.getByText("מעקב אחר המחיר", { exact: true }).click();
  await page.getByRole("spinbutton", { name: "יעד מחיר בשקלים" }).fill("50");
  await page.getByRole("button", { name: "שמירת יעד" }).click();
  await expect(page.getByText("יעד המחיר נשמר בדפדפן.")).toBeVisible();
  await page.getByRole("link", { name: "לרשימת מעקב המחירים" }).click();
  await expect(page.getByText("יעד המחיר הושג")).toBeVisible();
  const href = await page.getByRole("link", { name: "עדכון דרך RSS" }).getAttribute("href");
  expect(href).toBeTruthy();
  const feed = await request.get(BASE + href);
  expect(feed.headers()["content-type"]).toContain("application/rss+xml");
  expect(await feed.text()).toContain("<item>");
  const changedVariant = new URL(BASE + href);
  changedVariant.searchParams.set("variant", "000000000000000000000000");
  expect(await (await request.get(changedVariant.href)).text()).not.toContain("<item>");
  const belowCurrent = new URL(BASE + href);
  belowCurrent.searchParams.set("target", "40");
  expect(await (await request.get(belowCurrent.href)).text()).not.toContain("<item>");
  await expect(page.getByRole("link", { name: /Baseus/ }).first()).toHaveAttribute("href", "/products/1005000000888?via=watch");
  for (const width of [320, 1920]) {
    await page.setViewportSize({ width, height: 920 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: test.info().outputPath(`watchlist-${width}.png`) });
  }
});

test("a visitor from a channel post is credited to that channel on the affiliate click", async ({ page }) => {
  await page.goto(BASE + "/products/1005000000888?utm_source=telegram&utm_medium=social");
  await expect(page.getByRole("region", { name: "מחיר וקנייה" }).getByRole("link", { name: /בדיקת מחיר ב־AliExpress/ })).toHaveAttribute("href", "/go/1005000000888?source=telegram");
  await page.goto(BASE + "/products/1005000000888?utm_source=evil%22");
  await expect(page.getByRole("region", { name: "מחיר וקנייה" }).getByRole("link", { name: /בדיקת מחיר ב־AliExpress/ })).toHaveAttribute("href", "/go/1005000000888?source=catalog");
});

test("admin channels page drafts posts with check time and disclosure; nothing is sent", async ({ page, context }) => {
  await asAdmin(context);
  await page.goto(BASE + "/admin/channels");
  const drafts = page.getByRole("textbox", { name: /טיוטה למוצר/ });
  await expect(drafts.first()).toBeVisible();
  const text = await drafts.first().inputValue();
  expect(text).toMatch(/נבדק .*ייתכן שהשתנה/);
  expect(text).toContain("קישור שותפים");
  expect(text).toMatch(/\/products\/\d+\?utm_source=telegram/);
  expect(text).not.toContain("77.70"); // the withheld stale price
});

test("cron rejects a wrong secret and runs the import with the right one", async ({ request }) => {
  expect((await request.get(BASE + "/api/cron/catalog", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401);
  const res = await request.get(BASE + "/api/cron/catalog", { headers: AUTH, timeout: 60000 });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.discovery.status).toBe("succeeded");
  expect(body.discovery.stats.calls).toBe(30);
  expect(body.discovery.stats.inserted).toBeGreaterThan(100);
  expect(body.discovery.stats.publishedNew).toBeGreaterThan(50);
  expect(body.discovery.stats.duplicatesInRun).toBeGreaterThan(0);
  expect(body.prices.stats.updated).toBeGreaterThan(0);
  expect(body.prices.stats.missing).toBeGreaterThanOrEqual(1); // 1005000000777 is never returned
  firstInserted = body.discovery.stats.inserted;
});

test("a second run goes deeper and never inserts a product twice", async ({ request }) => {
  const res = await request.get(BASE + "/api/cron/catalog", { headers: AUTH, timeout: 60000 });
  const body = await res.json();
  expect(res.status()).toBe(200);
  // Re-seen shared-pool products are updates, not inserts or new publications.
  expect(body.discovery.stats.updated).toBeGreaterThan(0);
  expect(body.discovery.stats.inserted + body.discovery.stats.updated).toBe(body.discovery.stats.uniqueInRun);
  // Every published product is now detail-checked recently, so nothing is due again.
  expect(body.prices.stats.calls).toBeLessThanOrEqual(10);
  void firstInserted;
});

test("price check and import run as separate jobs", async ({ request }) => {
  const prices = await request.get(BASE + "/api/cron/catalog?job=prices", { headers: AUTH, timeout: 60000 });
  expect(prices.status()).toBe(200);
  const pb = await prices.json();
  expect(pb.discovery).toBeNull(); // a price check spends no search calls
  expect(pb.prices.runId).toBeGreaterThan(0);
  expect((await request.get(BASE + "/api/cron/catalog?job=nope", { headers: AUTH })).status()).toBe(400);
  const disc = await request.get(BASE + "/api/cron/catalog?job=discover", { headers: AUTH, timeout: 60000 });
  expect(disc.status()).toBe(200);
  expect((await disc.json()).prices).toBeNull(); // an import spends no price-check calls
  // Refusal of a concurrent start (409 RUN_IN_PROGRESS) is covered by unit tests on the
  // real SQL; here every term is exhausted, so runs finish too fast to overlap reliably.
});

test("link check job follows affiliate links to the same product", async ({ request }) => {
  test.setTimeout(90_000); // 40 paced checks (~0.8 s each) outlast the 30 s default
  const res = await request.get(BASE + "/api/cron/catalog?job=links", { headers: AUTH, timeout: 60000 });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.discovery).toBeNull();
  expect(body.prices).toBeNull();
  // 40 links per run since 2026-11-23 (25 before, 8 before that): 311 live links were unchecked.
  expect(body.links.stats.checked).toBe(40);
  // The seeded products' links (777, 888) have no fixture redirect: unverifiable, not unpublished.
  expect(body.links.stats.ok + body.links.stats.broken).toBe(40);
  expect(body.links.stats.ok).toBeGreaterThanOrEqual(38);
  expect(body.links.stats.withAffParams).toBe(body.links.stats.ok);
  expect(body.links.stats.unpublished).toBe(0);
});

test("storefront reads the database and shows detail-checked prices with their age", async ({ page }) => {
  // The price job checks the highest-selling products first, within a call budget, so
  // list by sales. The seeded stale product sorts first (most sales); skip it.
  // A later import run (previous test) can add newer best sellers that are not checked yet,
  // so scan the first two pages.
  const hrefs: string[] = [];
  for (const pg of [1, 2]) {
    await page.goto(BASE + "/deals?sort=orders&page=" + pg);
    await expect(page.locator(".dp-product").first()).toBeVisible();
    hrefs.push(...((await page.locator('a[href^="/products/"]:not([href*="1005000000777"])').evaluateAll((els) =>
      els.map((e) => e.getAttribute("href")!))) as string[]));
  }
  expect(hrefs.length).toBeGreaterThan(0);
  let href = "";
  for (const h of [...new Set(hrefs)]) {
    await page.goto(BASE + h);
    if (await page.getByText(/בדיקה לפי מזהה מוצר.*נבדק/).count()) { href = h; break; }
  }
  expect(href, "a listed product shows a detail-checked price").not.toBe("");
  refreshedId = href.split("/").pop()!.split("?")[0];
  await page.getByText("איך המחיר נבדק?", { exact: true }).click();
  await expect(page.getByText(/בדיקה לפי מזהה מוצר.*נבדק/)).toBeVisible();
  // Detail fixture answers in USD (search ILS / 3.7 × 1.04, TEST FIXTURE). The search rows
  // carry no USD price to confirm against, so the fresh USD quote is shown as USD — never relabelled ILS.
  const search = 9.9 + (Number(refreshedId.slice(-3)) % 200) * 4;
  const expected = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(((search / 3.7) * 1.04).toFixed(2)));
  await expect(page.getByRole("region", { name: "מחיר וקנייה" }).locator("strong").first()).toHaveText(expected);
  await expect(page.getByText(/SKU 99/)).toBeVisible();
});

test("affiliate redirect is immediate and the click is stored", async ({ request }) => {
  const res = await request.get(BASE + `/go/${refreshedId}?source=catalog`, { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers().location).toMatch(/^https:\/\/s\.click\.aliexpress\.com\/e\/TEST_CATALOG_/);
});

test("admin dashboard shows totals, price gaps with explanations, runs and clicks", async ({ page, context }) => {
  await asAdmin(context);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(BASE + "/admin/catalog");
    await expect(page.getByText(/מסד נתונים ייעודי .*: מוגדר/)).toBeVisible();
    await expect(page.getByText(/חדשים שפורסמו היום:/)).toBeVisible();
    await expect(page.getByText(/מפורסמים ללא מחיר עדכני: 1/)).toBeVisible();
    const clicks = page.getByRole("listitem").filter({ hasText: "קליקים ל־AliExpress ב־30 יום:" });
    // /go writes the click after it responds (next/server after()), so the first render may precede the insert.
    await expect(async () => {
      await page.reload();
      await expect(clicks.locator("strong")).toHaveText(/^[1-9][\d,]*$/, { timeout: 1000 });
    }).toPass({ timeout: 15000 });
    await expect(page.getByRole("heading", { name: "פערי מחיר: חיפוש מול בדיקת מוצר" })).toBeVisible();
    await expect(page.getByText(/המטבע שונה בין החיפוש לבדיקת המוצר/).first()).toBeVisible();
    // Search quotes are ILS-only and detail quotes USD: no same-currency comparison is possible, so none is invented.
    await expect(page.getByRole("cell", { name: "לא ניתן להשוואה (מטבע שונה)" }).first()).toBeVisible();
    await expect(page.getByText(/הווריאציה \(sku_id\) שונה/)).toHaveCount(0);
    // Located by its heading: React's streamed segments leave empty `<table hidden>` nodes at the end of <body>.
    const runs = page.locator("section").filter({ has: page.getByRole("heading", { name: "הרצות אחרונות" }) });
    await expect(runs.locator("table tbody tr")).toHaveCount(7); // 2×(discover+prices) + prices + discover + links
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/admin-catalog-populated-${width}.png`, fullPage: true });
  }
});

test("admin can unpublish a product; it disappears from the storefront and /go", async ({ page, context, request }) => {
  await asAdmin(context);
  await page.goto(BASE + "/admin/catalog");
  const res = await page.evaluate(async (id) => {
    const r = await fetch("/api/admin/catalog", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "unpublish", productId: id }) });
    return r.status;
  }, refreshedId);
  expect(res).toBe(200);
  expect((await request.get(BASE + `/go/${refreshedId}`, { maxRedirects: 0 })).status()).toBe(404);
});


test("private settlements viewer maps CSV without combining currencies", async ({ page, context }) => {
  await asAdmin(context);
  await page.goto(BASE + "/admin/orders");
  const section = page.locator("section").filter({ has: page.getByRole("heading", { name: "בדיקת דוח התחשבנות מ־AliExpress Portals" }) });
  await section.getByLabel("קובץ התחשבנות CSV").setInputFiles({
    name: "fixture.csv", mimeType: "text/csv",
    buffer: Buffer.from("Ref,Status,Final Commission,Currency\n1,Completed Settlement,4.50,USD\n2,Settled,2.10,EUR\n3,Buyer Confirmed Receipt,200,USD"),
  });
  await section.getByLabel("מזהה שורת הזמנה או תנועה ייחודי").selectOption("0");
  await section.getByLabel("סטטוס התחשבנות").selectOption("1");
  await section.getByLabel("סכום עמלה סופי ביחידות מטבע").selectOption("2");
  await section.getByLabel("מטבע ההתחשבנות").selectOption("3");
  await section.getByRole("button", { name: "סיכום הדוח" }).click();
  await expect(section.getByText("4.5 USD", { exact: true })).toBeVisible();
  await expect(section.getByText("2.1 EUR", { exact: true })).toBeVisible();
  await expect(section.getByText("200 USD", { exact: true })).toHaveCount(0);
});
