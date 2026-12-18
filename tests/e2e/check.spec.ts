import { expect, test } from "@playwright/test";
const BASE = "http://127.0.0.1:3101";

test("check: empty search page, unknown product, unsafe link are honest", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/check");
  await expect(page.getByRole("heading", { name: "האם זה מחיר טוב?" })).toBeVisible();
  await page.goto(BASE + "/check?q=" + encodeURIComponent("https://evil.example/item/1005006123456789.html"));
  await expect(page.locator("main")).not.toContainText("מחיר טוב לפי");
  await page.goto(BASE + "/check?id=1005006123456789");
  await expect(page.getByRole("heading", { name: "המוצר אינו בקטלוג שלנו" })).toBeVisible();
  await page.goto(BASE + "/check?q=" + encodeURIComponent("<script>alert(1)</script>"));
  await expect(page.locator("script", { hasText: "alert(1)" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

for (const w of [320, 390, 1280]) {
  test("check layout " + w, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto(BASE + "/check?q=" + encodeURIComponent("zzzz-לא-קיים"));
    await expect(page.getByRole("heading", { name: "לא מצאנו מוצר כזה בקטלוג" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
