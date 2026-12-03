import { test, expect } from "@playwright/test";

test("without API the brand-first homepage never markets generic fallback products", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".dpb-hero-shell")).toBeVisible(); // hero class since a425f8f
  await expect(page.locator(".fp-banners")).toHaveCount(0);
  await expect(page.locator(".fp-product-promos")).toHaveCount(0);
  await expect(page.locator(".dp-promotion-banner-link")).toHaveAttribute("href", "/promotions");
  await expect(page.locator(".dp-promotion-banner-art")).toHaveJSProperty("complete", true);
  expect(await page.locator(".dp-promotion-banner-art").evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole("heading", { name: /המותגים שאתם מכירים/ })).toBeVisible();
  await page.goto("/brands");
  await expect(page.getByRole("heading", { name: "מוצרים של מותגים מזוהים עדיין נבדקים" })).toBeVisible();
});

test("a scheduled campaign includes valid off-catalog products and retains tracked catalog links", async ({ page, request }) => {
  const origin = "http://127.0.0.1:3105";
  const refresh = await request.get(origin + "/api/cron/catalog?job=promotions", { headers: { Authorization: "Bearer fixture-cron-secret-0123456789abcdef" } });
  expect(refresh.ok()).toBeTruthy();
  expect((await refresh.json()).campaignListsWithProducts).toBeGreaterThan(0);
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 880 });
    await page.goto(origin + "/promotions");
    await expect(page.getByRole("heading", { name: "TEST FIXTURE Weekly Deals" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Ended Sale|Broken|Best Seller/ })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "TEST FIXTURE Weekly Deals" }).locator(".dp-promotion-card")).toHaveCount(2);
    await expect(page.locator(".dp-promotion-card[href*='1005000000777']")).toHaveCount(0);
    await expect(page.locator(".dp-promotion-card[href*='1005000000888']")).toHaveAttribute("href", "/products/1005000000888?via=promotions");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `/tmp/dealpilot-campaign-shelf-${width}.png` });
  }
  const offCatalog = page.getByRole("region", { name: "TEST FIXTURE Weekly Deals" }).locator("a[href^='/go/promotion/']");
  const dest = await request.get(origin + (await offCatalog.getAttribute("href")) + "?url=https://example.test", { maxRedirects: 0 });
  expect(dest.status()).toBe(307);
  expect(dest.headers().location).toMatch(/^https:\/\/s\.click\.aliexpress\.com\/e\/TEST_BANNER_/);
  const generated = await request.get(origin + "/go/promotion/1005200017543", { maxRedirects: 0 });
  expect(generated.headers().location).toBe("https://s.click.aliexpress.com/e/TEST_BANNER_1005200017543");
  const source = page.locator('a[href="/go/promotion/1005200029324?link=source"]');
  await expect(source).toContainText("קישור ישיר ל־AliExpress");
  await expect(source).not.toHaveAttribute("rel", /sponsored/);
  const direct = await request.get(origin + "/go/promotion/1005200029324?link=source&url=https://example.test", { maxRedirects: 0 });
  expect(direct.headers().location).toBe("https://www.aliexpress.com/item/1005200029324.html");
  expect((await request.get(origin + "/go/promotion/99999999999")).status()).toBe(404);
  await page.locator(".dp-promotion-card[href*='1005000000888']").click();
  await expect(page).toHaveURL(/\/products\/1005000000888\?via=promotions$/);
  await expect(page.locator("#product-purchase-link")).toHaveAttribute("href", /placement=promotions$/);
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 880 });
    await page.goto(origin);
    await expect(page.locator("#home-promotions-title")).toHaveText("TEST FIXTURE Weekly Deals");
    // V2: campaigns live in "מבצעים חמים" after the hero and categories (owner brief 2026-12-02), not above the hero.
    const hot = page.locator("section").filter({ has: page.getByRole("heading", { name: "מבצעים חמים" }) });
    await expect(hot.locator(".dp-promotion-home")).toBeVisible();
    await expect(hot.locator("#home-promotions-title")).toHaveText("TEST FIXTURE Weekly Deals");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.locator(".dp-promotion-home").screenshot({ path: `/tmp/dealpilot-campaign-home-${width}.png` });
  }
});

test.describe("isolated Affiliate API fixture on 3104", () => {
  test.use({ baseURL: "http://127.0.0.1:3104" });
  test("the public storefront lists only corroborated brand items, not generic campaign links", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".dpb-hero-shell")).toBeVisible(); // hero class since a425f8f
    await expect(page.locator(".fp-banners")).toHaveCount(0);
    // First visit to a cold catalog shows "מתעדכן" while it builds in the background (by design).
    await expect
      .poll(async () => {
        await page.goto("/brands");
        return page.locator(".fp-brand-card").count();
      }, { timeout: 30000, intervals: [1000, 2000, 3000] })
      .toBeGreaterThan(0);
    await page.locator(".fp-brand-card").first().click();
    await expect(page.locator(".dp-product").first()).toBeVisible();
    await expect(page.locator(".dp-product").first().getByRole("link", { name: /^לכל מוצרי המותג / })).toBeVisible();
  });
});
