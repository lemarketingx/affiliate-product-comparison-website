import { test, expect } from "@playwright/test";
// Port 3105: fixture provider + fixture Supabase. TEST FIXTURE data, not live evidence.
const BASE = "http://127.0.0.1:3105";

test("CHECK with 3 stored checks refuses to judge and still shows chart, costs and buy link", async ({ page }) => {
  await page.goto(BASE + "/check?id=1005000000888");
  await expect(page.getByRole("heading", { name: "אין מספיק נתונים כדי לקבוע אם המחיר משתלם" })).toBeVisible();
  await expect(page.getByRole("region", { name: "היסטוריית המחיר שבדקנו" })).toBeVisible();
  await expect(page.getByText("לא ידוע. הספק לא מחזיר עלות משלוח")).toBeVisible();
  const buy = page.locator("a.st-cta");
  await expect(buy).toHaveAttribute("href", /\/go\/1005000000888\?source=catalog&placement=check/);
  await expect(buy).toHaveAttribute("rel", /sponsored/);
});

test("CHECK with a withheld (stale) price does not judge", async ({ page }) => {
  await page.goto(BASE + "/check?id=1005000000777");
  await expect(page.getByRole("heading", { name: "אין כרגע מחיר עדכני לבדיקה" })).toBeVisible();
  await expect(page.getByRole("region", { name: "היסטוריית המחיר שבדקנו" })).toHaveCount(0);
});

test("CHECK accepts a pasted product link and finds the same product", async ({ page }) => {
  await page.goto(BASE + "/check?q=" + encodeURIComponent("https://he.aliexpress.com/item/1005000000888.html?spm=a2g0o"));
  await expect(page.getByRole("heading", { name: "אין מספיק נתונים כדי לקבוע אם המחיר משתלם" })).toBeVisible();
});

test("CHECK text search lists catalog matches", async ({ page }) => {
  await page.goto(BASE + "/check?q=" + encodeURIComponent("מטען"));
  await expect(page.locator(".ck-results a").first()).toBeVisible();
});
