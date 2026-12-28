import { test, expect, type BrowserContext } from "@playwright/test";
import { encode } from "next-auth/jwt";

// These tests act as a shopper: automated user agents are not counted (lib/click-filter.ts).
test.use({ userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36" });

// Port 3105: fixture Supabase (pglite running every real migration). A KSP catalog larger than the
// former 200-product limit is imported through the admin API, published with the eligibility batch and
// browsed: search, filters, sort, paging beyond page 4, exact price, affiliate redirect and no leak of
// commission or admin data. TEST FIXTURE data, not live evidence.
const BASE = "http://127.0.0.1:3105";
test.describe.configure({ mode: "serial" });

async function asAdmin(context: BrowserContext) {
  const value = await encode({
    secret: process.env.DEALPILOT_QA_SECRET!,
    token: { name: "QA administrator", email: "qa@example.invalid", adminGithubId: "123" },
    maxAge: 600,
  });
  await context.addCookies([{ name: "next-auth.session-token", value, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
}

const N = 260;
const uin = (i: number) => String(700000 + i);
function csv(from: number, to: number) {
  const rows = ["uin,name,category,price,sale_price,commission_percent,url,image"];
  for (let i = from; i < to; i++) {
    const sale = i % 10 === 0;
    const price = 100 + i;
    rows.push([uin(i), `TEST FIXTURE מטען קיר מהיר ${i} Anker`, "מחשבים וסלולר", sale ? price + 50 : price, sale ? price : "", 4,
      `https://ksp.co.il/appkey/22461/item/${uin(i)}`, `https://img.ksp.co.il/item/${uin(i)}/b_1.jpg`].join(","));
  }
  return rows.join("\n");
}

test("admin imports a 260+ product KSP catalog and publishes every eligible draft", async ({ context, request }) => {
  await asAdmin(context);
  const post = (data: unknown) => context.request.post(BASE + "/api/admin/providers", { data, headers: { Origin: BASE } });
  for (const [a, b] of [[0, 200], [200, N]] as const) {
    const r = await post({ action: "import", format: "csv", text: csv(a, b) });
    expect(r.ok(), await r.text()).toBeTruthy();
  }
  const extra = await post({ action: "import", format: "csv", text: [
    "uin,name,category,price,url,image",
    `799001,TEST FIXTURE שואב אבק רובוטי Dreame L10,מוצרי חשמל,2500,https://ksp.co.il/appkey/22461/item/799001,https://img.ksp.co.il/item/799001/b_1.jpg`,
    `799002,TEST FIXTURE שמפו לשיער,פארם,30,https://ksp.co.il/appkey/22461/item/799002,https://img.ksp.co.il/item/799002/b_1.jpg`,
    `799003,TEST FIXTURE פריט בלי תמונה,לבית,99,https://ksp.co.il/appkey/22461/item/799003,`,
  ].join("\n") });
  expect(extra.ok()).toBeTruthy();
  const pub = await (await post({ action: "publish_eligible" })).json();
  expect(pub.published).toBeGreaterThanOrEqual(N + 1);
  expect(pub.held.restricted).toBeGreaterThanOrEqual(1);
  expect(pub.held.no_image).toBeGreaterThanOrEqual(1);
  // The public API never accepts the admin action without a session.
  expect((await request.post(BASE + "/api/admin/providers", { data: { action: "publish_eligible" }, headers: { Origin: BASE }, maxRedirects: 0 })).status()).not.toBe(200);
});

test("the Israel catalog shows real totals, pages beyond the first 200 and the stored price", async ({ page }) => {
  await page.goto(BASE + "/deals?market=il");
  await expect(page.getByRole("heading", { level: 1, name: "קונים בישראל" })).toBeVisible();
  const count = page.locator(".tc-count strong");
  const total = Number((await count.textContent())!.replace(/[^\d]/g, ""));
  expect(total).toBeGreaterThanOrEqual(N + 1);
  await expect(page.locator(".tc-offer-grid article")).toHaveCount(48);
  // No per-card price notes; one listing-level note with the disclosure link.
  await expect(page.getByText("ייתכן שהמחיר השתנה")).toHaveCount(0);
  await expect(page.getByText("המחיר לא אומת")).toHaveCount(0);
  await expect(page.locator(".tc-listing-note").getByRole("link", { name: "גילוי נאות" })).toHaveAttribute("href", "/disclosure");
  // Page 5 holds products 193–240: beyond the former 200 limit.
  await page.goto(BASE + "/deals?market=il&sort=price_asc&page=5");
  await expect(page.locator(".tc-offer-grid article")).toHaveCount(48);
  const card = page.locator(".tc-offer-grid article").filter({ hasText: "מהיר 231 " });
  await expect(card).toHaveCount(1);
  await expect(card.locator(".tc-offer-price strong")).toHaveText("₪331");
  await expect(card.locator(".tc-offer-price s")).toHaveCount(0);
  const sale = page.locator(".tc-offer-grid article").filter({ hasText: "מהיר 200 " });
  await expect(sale.locator(".tc-offer-price strong")).toHaveText("₪300");
  await expect(sale.locator(".tc-offer-price s")).toHaveText("₪350");
  await expect(sale.locator(".tc-off")).toHaveText("−14%");
  await expect(page.locator("a[rel=prev]")).toHaveAttribute("href", /page=4/);
  // Commission and admin fields never reach the public HTML.
  const html = await page.content();
  for (const k of ["commission", "hold_reason", "appkey/22461"]) expect(html, k).not.toContain(k);
});

test("search, category, brand, price range and sale filters are server-side and live in the URL", async ({ page }) => {
  await page.goto(BASE + "/deals?market=il&q=" + encodeURIComponent("שואב רובוטי"));
  await expect(page.locator(".tc-offer-grid article")).toHaveCount(1);
  await expect(page.locator(".tc-offer-grid article")).toContainText("Dreame");
  await page.goto(BASE + "/deals?market=il&tc=appliances");
  await expect(page.locator(".tc-offer-grid article")).toHaveCount(1);
  await page.goto(BASE + "/deals?market=il&brand=Anker&min=200&max=229");
  await expect(page.locator(".tc-count strong")).toHaveText("30");
  await page.goto(BASE + "/deals?market=il&sale=1&sort=discount");
  await expect(page.locator(".tc-count strong")).toHaveText("26");
  await expect(page.locator(".tc-offer-grid .tc-off").first()).toBeVisible();
  // The filter form submits to the same URL state.
  await page.goto(BASE + "/deals?market=il");
  await page.getByRole("searchbox", { name: "חיפוש מוצר בישראל" }).fill("Dreame");
  await page.getByRole("search", { name: "חיפוש וסינון מוצרים בישראל" }).getByRole("button", { name: "חיפוש", exact: true }).click();
  await expect(page).toHaveURL(/market=il.*q=Dreame/);
  await expect(page.locator(".tc-offer-grid article")).toHaveCount(1);
  // Restricted and incomplete products stay drafts.
  await page.goto(BASE + "/deals?market=il&q=" + encodeURIComponent("שמפו"));
  await expect(page.locator(".tc-offer-grid article")).toHaveCount(0);
});

test("a product beyond the first 200 redirects to its stored KSP affiliate link", async ({ request }) => {
  const r = await request.get(BASE + "/go/ksp/" + uin(250) + "?placement=israel", { maxRedirects: 0 });
  expect([302, 303, 307, 308]).toContain(r.status());
  expect(r.headers().location).toBe("https://ksp.co.il/appkey/22461/item/" + uin(250));
  // A draft (restricted) product never redirects.
  const held = await request.get(BASE + "/go/ksp/799002", { maxRedirects: 0 });
  expect(held.status()).toBe(404);
});

test("admin sees catalog health, filters by issue and pages server-side", async ({ context, page }) => {
  await asAdmin(context);
  await page.goto(BASE + "/admin/providers");
  await expect(page.getByRole("heading", { name: "מצב קטלוג KSP" })).toBeVisible();
  await expect(page.locator(".dp-kpi").first()).toContainText(/\d/);
  await page.goto(BASE + "/admin/providers?issue=restricted");
  await expect(page.getByText(/סה״כ 1 מוצרים בתוצאות/)).toBeVisible();
  await page.goto(BASE + "/admin/providers?status=published&page=3");
  await expect(page.getByText(/עמוד 3 מתוך/)).toBeVisible();
});

test("a KSP image that fails to load (blocked outside Israel, removed, 403) falls back to a branded tile", async ({ browser }) => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await page.route(/ksp\.co\.il\/.*\.(jpg|jpeg|png|webp)/i, (route) => route.fulfill({ status: 403, contentType: "text/html", body: "Forbidden" }));
    await page.goto(BASE + "/deals?market=il&sort=price_asc&page=5");
    const cards = page.locator(".tc-offer-grid article");
    await expect(cards).toHaveCount(48);
    for (let i = 0; i < 48; i += 4) await cards.nth(i).scrollIntoViewIfNeeded(); // lazy images start loading
    await expect(page.locator(".tc-offer-grid .bl-img-fallback")).toHaveCount(48);
    // No broken image icons remain and the media box keeps its size.
    const broken = await page.$$eval(".tc-offer-grid img", (imgs) => (imgs as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth === 0).length);
    expect(broken).toBe(0);
    const box = await cards.first().locator(".bl-card-media").boundingBox();
    expect(box!.height).toBeGreaterThan(100);
    await expect(cards.first().locator(".bl-img-fallback b")).toHaveText("Anker");
    // The home page no longer renders KSP path cards (search-first home, #76); a failed thumbnail there is not applicable.
    // The home must still load without console-breaking image errors when KSP images are blocked.
    await page.goto(BASE + "/");
    await expect(page.locator(".rd-hero")).toBeVisible();
    await context.close();
  }
});

test("an outbound click is reported in the admin by provider, source page, category and product", async ({ context, page, request }) => {
  const r = await request.get(BASE + "/go/ksp/" + uin(251) + "?placement=search", { maxRedirects: 0 });
  expect(r.status()).toBe(307);
  // A KSP purchase from TACHLES FIT is counted under its exact model and accessory kind; unknown values are dropped.
  expect((await request.get(BASE + "/go/ksp/" + uin(251) + "?placement=fit&model=dreame/l10s-ultra&kind=filter", { maxRedirects: 0 })).status()).toBe(307);
  expect((await request.get(BASE + "/go/ksp/" + uin(251) + "?placement=fit&model=evil/x&kind=<b>", { maxRedirects: 0 })).status()).toBe(307);
  // A visit to the Israel catalog is counted once per session (anonymous), for click-through rate.
  const viewed = page.waitForRequest((q) => q.url().endsWith("/api/view") && q.method() === "POST");
  await page.goto(BASE + "/deals?market=il");
  await viewed;
  expect((await request.post(BASE + "/api/view", { data: { page: "/admin" }, headers: { Origin: BASE } })).status()).toBe(204);
  await asAdmin(context);
  await expect(async () => {
    await page.goto(BASE + "/admin/clicks?days=7");
    await expect(page.getByRole("heading", { name: "ביצועים: קליקים, הכנסות ובריאות הקטלוג" })).toBeVisible();
    await expect(page.locator("tr", { hasText: "KSP · חיפוש" }).first()).toBeVisible({ timeout: 1000 });
    await expect(page.locator("tr", { hasText: "התאמת אביזרים · dreame/l10s-ultra/filter" }).first()).toBeVisible({ timeout: 1000 });
    await expect(page.getByRole("row", { name: /^התאמת אביזרים \d+$/ }).first()).toBeVisible({ timeout: 1000 });
    await expect(page.getByRole("region", { name: "שיעור הקלקה לפי עמוד" }).getByRole("row", { name: /^KSP · קטלוג ישראל [1-9]/ })).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15000 });
  await expect(page.getByRole("region", { name: "הכנסות מעמלות והמרות" })).toContainText("אין עדיין נתוני עסקאות");
  await expect(page.getByRole("region", { name: "בריאות הקטלוג" })).toContainText("עדכון מומלץ תוך 3 ימים");
  await expect(page.getByRole("region", { name: "לפי קטגוריה" }).getByRole("row", { name: /^מחשבים, סלולר וצילום \d+$/ })).toBeVisible();
  await expect(page.locator("tr", { hasText: "#" + uin(251) })).toContainText("מהיר 251");
  // The public never reaches the report.
  const anon = await request.get(BASE + "/admin/clicks", { maxRedirects: 0 });
  expect(anon.status()).not.toBe(200);
});
