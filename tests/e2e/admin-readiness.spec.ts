import { test, expect } from "@playwright/test";
import { encode } from "next-auth/jwt";
// Port 3105: fixture provider + fixture Supabase. Values are fixture data, not a commercial result.
const BASE = "http://127.0.0.1:3105";
test("commercial readiness: measured figures, and what is not measured says unknown", async ({ context, page }) => {
  const value = await encode({ secret: process.env.DEALPILOT_QA_SECRET!, token: { name: "QA administrator", email: "qa@example.invalid", adminGithubId: "123" }, maxAge: 600 });
  await context.addCookies([{ name: "next-auth.session-token", value, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
  await page.goto(BASE + "/admin/readiness");
  await expect(page.getByRole("heading", { name: "מוכנות מסחרית" })).toBeVisible();
  const t = page.getByTestId("readiness-table");
  for (const label of ["מוצרים עם מחיר תקף", "מוצרים עם מחיר ישן", "קישורים תקינים", "קישורים שבורים", "תמונות חסרות", "מפרטים מאומתים", "התאמות מאומתות (יצרן)", "התאמות לפי הצהרת מוכר", "פרויקטים עם סל רכישה מלא", "פרויקטים עם סל חלקי", "חיפושים ללא פתרון", "קטגוריות שאינן מוכנות לציבור"])
    await expect(t.getByRole("rowheader", { name: label })).toBeVisible();
  await expect(t.locator('td[data-key="images_loading"]')).toHaveText("לא ידוע");
  await expect(page.getByText("אין כאן הכנסה ואין הערכת הכנסה")).toBeVisible();
});
test("anonymous visitors cannot open the readiness page", async ({ page }) => {
  await page.goto(BASE + "/admin/readiness");
  await expect(page.getByRole("heading", { name: "מוכנות מסחרית" })).toHaveCount(0);
});
