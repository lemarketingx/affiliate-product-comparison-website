import { expect, test } from "@playwright/test";
const BASE = "http://127.0.0.1:3101";
test("design system page: primary button readable, no console errors, five consumer actions in nav", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(BASE + "/design");
  const c = await page.locator(".ds-btn--primary").first().evaluate((e) => getComputedStyle(e).color);
  expect(c).toBe("rgb(255, 255, 255)");
  const nav = page.getByRole("navigation", { name: "ניווט ראשי" });
  for (const n of ["תכננו לי קנייה", "בדקו לי מוצר", "מצאו מה מתאים לי", "הבית שלי", "חיפוש מוצרים"]) await expect(nav.getByRole("link", { name: n })).toBeVisible();
  expect(errors).toEqual([]);
});
