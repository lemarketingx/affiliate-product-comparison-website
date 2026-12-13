import { test, expect } from "@playwright/test";

// Port 3101: no provider. /start is a pure server page over the deterministic intent router.
const BASE = "http://127.0.0.1:3101";

test("entry routes the owner's examples to the right engine and explains why", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE + "/start");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("מה אתם רוצים לעשות היום?");
  await page.getByLabel("תארו מה אתם רוצים להשיג").fill("אני רוצה להתקין מצלמה בחצר בלי חשמל");
  await page.getByRole("button", { name: /תכל׳ס, מה צריך/ }).click();
  await expect(page).toHaveURL(/\/start\?q=/);
  await expect(page.getByRole("heading", { name: "תכנון פרויקט" })).toBeVisible();
  const cta = page.getByRole("link", { name: /לבנות תוכנית קנייה/ });
  await expect(cta).toHaveAttribute("href", /^\/autopilot\?t=wireless-camera/);
  // The label must be readable on the dark button (white on indigo-black), not inherited link colour.
  const color = await cta.evaluate((el) => getComputedStyle(el).color);
  expect(color).toBe("rgb(255, 255, 255)");
  expect(errors).toEqual([]);
});

test("unbuilt engines are shown as unavailable and a check question degrades honestly", async ({ page }) => {
  await page.goto(BASE + "/start?q=" + encodeURIComponent("האם כדאי לקנות מצלמת דרך"));
  await expect(page.getByRole("heading", { name: "בדיקת כדאיות לפני רכישה" })).toBeVisible();
  await expect(page.getByText("TACHLES CHECK עדיין לא זמין. בינתיים אפשר לחפש בקטלוג.")).toBeVisible();
  await expect(page.locator(".st-engines .is-soon")).toHaveCount(2);
  await expect(page.locator(".st-engines .is-ready")).toHaveCount(2);
});

test("garbage input is not routed and markup is escaped", async ({ page }) => {
  await page.goto(BASE + "/start?q=" + encodeURIComponent("<img src=x onerror=alert(1)>"));
  await expect(page.locator("main img[src='x']")).toHaveCount(0);
});

for (const w of [320, 390, 768, 1280, 1920]) {
  test(`no horizontal scroll and controls are 44px at ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(BASE + "/start?q=" + encodeURIComponent("מסנן ל Roborock S8"));
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over).toBeLessThanOrEqual(0);
    const small = await page.$$eval(".st-form button, .st-cta, .st-examples a", (els) => els.filter((e) => e.getBoundingClientRect().height < 44).length);
    expect(small).toBe(0);
    const decline = page.getByRole("button", { name: "דחה הכל" });
    if (await decline.isVisible()) await decline.click();
    await page.screenshot({ path: `test-results/start-${w}.png`, fullPage: true });
  });
}
