import { test, expect, type BrowserContext } from "@playwright/test";
import { encode } from "next-auth/jwt";

// These tests act as a shopper: automated user agents are not counted (lib/click-filter.ts).
test.use({ userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36" });

// Port 3105: fixture provider + fixture Supabase (pglite running the real migrations).
// TACHLES FIT end to end on TEST FIXTURE rows 1005000000901–908 (not live evidence).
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

test("finder leads to the exact model; seller-named matches are marked possible, the device is excluded", async ({ page }) => {
  await page.goto(BASE + "/fit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("מה מתאים למכשיר שלי?");
  await page.locator("#fit-brand").selectOption("dreame");
  await page.locator("#fit-model").selectOption("dreame/l10s-ultra");
  await page.getByRole("button", { name: "בואו נראה מה מתאים" }).click();
  await expect(page).toHaveURL(/\/fit\/dreame\/l10s-ultra$/);
  const cards = page.locator(".fit-card");
  await expect(cards).toHaveCount(2);
  await expect(cards.getByText("תואם לפי הצהרת המוכר: בדקו התאמה לפני הרכישה")).toHaveCount(2);
  await expect(cards.getByText("התאמה מאומתת")).toHaveCount(0);
  await expect(page.getByText("7000Pa")).toHaveCount(0);
  // The bags row has a 50-hour-old price: FIT lists only products with a current price, so it is not shown at all.
  await expect(cards.filter({ hasText: "שקיות אבק תואמות" })).toHaveCount(0);
});

test("similar model names do not leak and unknown paths are a real 404", async ({ page, request }) => {
  await page.goto(BASE + "/fit/roborock/s7");
  await expect(page.locator(".fit-card")).toHaveCount(0);
  await expect(page.getByText(/אנחנו לא מנחשים התאמה/).first()).toBeVisible();
  await page.goto(BASE + "/fit/roborock/s7-maxv-ultra");
  await expect(page.locator(".fit-card")).toHaveCount(1);
  for (const path of ["/fit/dreame/l99", "/fit/dyson", "/fit/dreame/l10s-ultra/battery", "/fit/accessories/x"])
    expect((await request.get(BASE + path, { maxRedirects: 0 })).status(), path).toBe(404);
  const r = await request.get(BASE + "/fit?model=dreame/l10s-ultra&kind=filter", { maxRedirects: 0 });
  expect(r.status()).toBe(307);
  expect(r.headers().location).toContain("/fit/dreame/l10s-ultra?kind=filter");
});

test("a manufacturer part number is a verified match with its source", async ({ page }) => {
  await page.goto(BASE + "/fit/xiaomi/s10");
  await expect(page.locator(".fit-card").getByText("התאמה מאומתת").first()).toBeVisible();
  await expect(page.getByText(/B106GL-ZX/).first()).toBeVisible();
});

test("/go sends FIT parts to the stored affiliate link only", async ({ request }) => {
  const ok = await request.get(BASE + "/go/1005000000902?placement=fit&model=dreame/l10s-ultra&kind=filter", { maxRedirects: 0 });
  expect(ok.status()).toBe(307);
  expect(new URL(ok.headers().location).hostname).toMatch(/aliexpress\.com$/);
  const device = await request.get(BASE + "/go/1005000000908?placement=fit", { maxRedirects: 0 });
  expect(device.status()).toBe(404);
});

test("a model page changes model and kind in place; models without products are not offered", async ({ page }) => {
  await page.goto(BASE + "/fit/dreame/l10s-ultra");
  await expect(page.locator("#fit-model option", { hasText: "Roborock S7 " })).toHaveCount(0);
  await page.locator(".fit-switch summary").click();
  await page.locator("#fit-kind").selectOption("filter");
  await expect(page).toHaveURL(/\/fit\/dreame\/l10s-ultra\?kind=filter$/);
  await expect(page.locator(".fit-card")).toHaveCount(2);
  await page.locator("#fit-brand").selectOption("roborock");
  await page.locator("#fit-model").selectOption("roborock/s8-pro-ultra");
  await expect(page).toHaveURL(/\/fit\/roborock\/s8-pro-ultra/);
});

test("on a phone the first buy button is on the first two screens' worth of scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE + "/fit/dreame/l10s-ultra");
  await expect(page.locator(".fit-buy").first()).toBeVisible();
  const box = await page.locator(".fit-buy").first().boundingBox();
  expect(box!.y + box!.height).toBeLessThan(844 * 1.25);
  // The match level stays above the button it qualifies.
  const badge = await page.locator(".fit-card .fit-badge").first().boundingBox();
  expect(badge!.y).toBeLessThan(box!.y);
});

test("model page fits 320px without horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(BASE + "/fit/dreame/l10s-ultra");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("admin can reject and restore a match; anonymous callers are refused", async ({ page, context, request }) => {
  expect((await request.post(BASE + "/api/admin/fit", { data: { action: "sync" } })).status()).toBe(401);
  await asAdmin(context);
  await page.goto(BASE + "/admin/fit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("TACHLES FIT: התאמת אביזרים");
  await expect(page.getByText(/מותגים: 3/)).toBeVisible();
  const api = (data: object) => page.request.post(BASE + "/api/admin/fit", { data, headers: { origin: BASE } });
  expect((await api({ action: "decide", productId: "1005000000902", model: "dreame/l99", decision: "reject" })).status()).toBe(400);
  expect((await api({ action: "decide", productId: "1005000000902", model: "dreame/l10s-ultra", decision: "reject" })).status()).toBe(200);
  await page.goto(BASE + "/fit/dreame/l10s-ultra");
  await expect(page.locator(".fit-card")).toHaveCount(1);
  await page.goto(BASE + "/admin/fit");
  await expect(page.getByText("נדחה").first()).toBeVisible();
  expect((await api({ action: "decide", productId: "1005000000902", model: "dreame/l10s-ultra", decision: "clear" })).status()).toBe(200);
  await page.goto(BASE + "/fit/dreame/l10s-ultra");
  await expect(page.locator(".fit-card")).toHaveCount(2);
  // Click measurement end to end: one more FIT purchase click is counted once, under its exact model and kind.
  const clicks = async () => {
    await page.goto(BASE + "/admin/fit");
    const t = await page.getByText(/^Dreame L10s Ultra · פילטר: \d+$/).textContent().catch(() => null);
    return t ? Number(t.split(": ")[1]) : 0;
  };
  const before = await clicks();
  expect((await page.request.get(BASE + "/go/1005000000902?placement=fit&model=dreame/l10s-ultra&kind=filter", { maxRedirects: 0 })).status()).toBe(307);
  await expect.poll(clicks, { timeout: 15000 }).toBe(before + 1);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(BASE + "/admin/fit");
    await page.screenshot({ path: `test-results/admin-fit-${width}.png`, fullPage: true });
  }
});

test("admin verification records: invalid refused, valid saved and listed, deleted; no console errors", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  await asAdmin(context);
  await page.goto(BASE + "/admin/fit");
  const api = (record: object) => page.request.post(BASE + "/api/admin/fit", { data: { action: "verify_save", record }, headers: { origin: BASE } });
  const base = { model: "dreame/l10s-ultra", kind: "filter" };
  expect((await api({ ...base, level: "verified" })).status()).toBe(400);
  expect((await api({ ...base, level: "verified", partNumber: "RAA1-AB12", sourceUrl: "https://evil.example/p", checkedAt: "2026-12-01", evidence: "official quote" })).status()).toBe(400);
  expect((await api({ model: "dreame/l99", kind: "filter", level: "possible" })).status()).toBe(400);
  const ok = await api({ ...base, level: "verified", partNumber: "RAA1-AB12", sourceUrl: "https://www.dreametech.com/p", sourceName: "Dreame", checkedAt: "2026-12-01", evidence: "official quote" });
  expect(ok.status()).toBe(200);
  await page.goto(BASE + "/admin/fit");
  await expect(page.getByRole("heading", { name: /רשומות אימות מול היצרן \(1\)/ })).toBeVisible();
  await expect(page.getByText("RAA1-AB12")).toBeVisible();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(BASE + "/admin/fit");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/admin-fit-verification-${width}.png`, fullPage: true });
  }
  await page.getByRole("button", { name: "מחיקה" }).click();
  await expect(page.getByRole("heading", { name: /רשומות אימות מול היצרן \(0\)/ })).toBeVisible();
  expect(errors).toEqual([]);
});
