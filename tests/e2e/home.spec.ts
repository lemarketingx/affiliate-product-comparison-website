import { expect, test } from "@playwright/test";
const BASE = "http://127.0.0.1:3101";

test("HOME: add item, warranty, upkeep reminder, repurchase list, persistence, export, delete", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(BASE + "/home");
  await expect(page.getByRole("heading", { name: "עוד אין כאן מוצרים" })).toBeVisible();
  await page.getByLabel("שם המוצר").fill("שואב רובוטי");
  await page.getByLabel("דגם (אם ידוע)").fill("Roborock S8");
  await page.getByLabel("תאריך רכישה").fill("2025-01-10");
  await page.getByLabel("אחריות (חודשים)").fill("12");
  await page.getByRole("button", { name: "הוסיפו לבית" }).click();
  await expect(page.getByText("האחריות הסתיימה")).toBeVisible();
  await expect(page.getByRole("link", { name: "חלקים ואביזרים מתאימים" })).toHaveAttribute("href", /^\/fit\/roborock\/s8(\?.*from=home.*)?$/); // hand-off adds the way back (from=home&ret=/home)
  await page.getByText("הוספת משימת תחזוקה").click();
  await page.getByLabel("מה עושים").fill("החלפת פילטר");
  await page.getByLabel("כל כמה ימים").fill("30");
  await page.getByLabel(/חלק מתכלה/).check();
  await page.getByRole("button", { name: "הוסיפו", exact: true }).click();
  await expect(page.getByRole("heading", { name: "רשימת רכישה חוזרת" })).toBeVisible();
  await expect(page.locator(".hm-chip", { hasText: "באיחור" })).toBeVisible();
  await page.getByRole("button", { name: "סמנו שבוצע היום" }).click();
  await expect(page.getByRole("heading", { name: "רשימת רכישה חוזרת" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "שואב רובוטי" })).toBeVisible();
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "ייצוא לקובץ" }).click();
  expect((await dl).suggestedFilename()).toBe("tachles-home.json");
  await page.getByRole("button", { name: "מחיקת כל המידע" }).click();
  await page.getByRole("button", { name: "כן, מחקו" }).click();
  expect(await page.evaluate(() => localStorage.getItem("tachles-home-v1"))).toBeNull();
  await expect(page.getByRole("heading", { name: "עוד אין כאן מוצרים" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("HOME: corrupted storage is ignored, not crashed", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tachles-home-v1", '{"v":1,"items":[{"id":"__proto__","name":"x"}]}'));
  await page.goto(BASE + "/home");
  await expect(page.getByRole("heading", { name: "עוד אין כאן מוצרים" })).toBeVisible();
});

for (const w of [320, 390, 1280]) {
  test("HOME layout " + w, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto(BASE + "/home");
    await expect(page.getByRole("heading", { name: "הוספת מוצר" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("HOME primary button is readable (white on dark)", async ({ page }) => {
  await page.goto(BASE + "/home");
  const color = await page.getByRole("button", { name: "הוסיפו לבית" }).evaluate((e) => getComputedStyle(e).color);
  expect(color).toBe("rgb(255, 255, 255)");
});
