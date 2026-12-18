import { expect, test } from "@playwright/test";

// Engine hand-off on the DEMO server (synthetic data): context survives the hop and the way back works.
test.use({ baseURL: "http://127.0.0.1:3106" });
test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem("dealpilot_analytics_choice_v2", "declined")); });

test("FIT → CHECK keeps the model and returns to the same FIT view", async ({ page }) => {
  await page.goto("/fit/roborock/s8-pro-ultra");
  const link = page.getByRole("link", { name: "בדקו אם המחיר משתלם" }).first();
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/check\?/);
  const bar = page.getByLabel("המידע שכבר מסרתם");
  await expect(bar).toContainText("דגם: Roborock S8 Pro Ultra");
  await bar.getByRole("link", { name: /חזרה לתוצאות ההתאמה/ }).click();
  await expect(page).toHaveURL(/\/fit\/roborock\/s8-pro-ultra/);
  await expect(page.locator("h1")).toContainText("S8 Pro Ultra");
});

test("CHECK → HOME pre-fills the add form, saves only after confirmation, and links back", async ({ page }) => {
  await page.goto("/home?add=" + encodeURIComponent("מכשיר לדוגמה") + "&from=check&ret=" + encodeURIComponent("/check?id=91000001") + "&model=roborock/s8-pro-ultra");
  await expect(page.getByLabel("המידע שכבר מסרתם")).toContainText("דגם: Roborock S8 Pro Ultra");
  const name = page.locator("form.hm-form input").first();
  await expect(name).toHaveValue("מכשיר לדוגמה");
  expect(await page.evaluate(() => localStorage.getItem("tachles_home_v1") ?? "")).not.toContain("מכשיר לדוגמה");
  await page.getByRole("button", { name: "הוסיפו לבית" }).click();
  await expect(page.getByText("מכשיר לדוגמה").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /חזרה לבדיקת המוצר/ })).toHaveAttribute("href", "/check?id=91000001");
});

test("HOME → FIT and HOME → PROJECT carry the way back", async ({ page }) => {
  await page.goto("/home");
  const f = page.locator("form.hm-form");
  await f.locator("input").nth(0).fill("Roborock S8 Pro Ultra");
  await f.locator("input").nth(1).fill("S8 Pro Ultra");
  await f.getByRole("button", { name: "הוסיפו לבית" }).click();
  const fit = page.getByRole("link", { name: "חלקים ואביזרים מתאימים" }).first();
  await expect(fit).toHaveAttribute("href", /from=home&ret=%2Fhome/);
  const proj = page.getByRole("link", { name: "תכננו פרויקט סביב הפריט" }).first();
  await proj.click();
  await expect(page.getByLabel("המידע שכבר מסרתם").getByRole("link", { name: /חזרה אל הבית שלי/ })).toBeVisible();
});

test("unsafe return targets are ignored", async ({ page }) => {
  for (const ret of ["https://evil.example/", "//evil.example", "/admin/catalog", "javascript:alert(1)"]) {
    await page.goto("/check?id=91000001&from=fit&ret=" + encodeURIComponent(ret));
    await expect(page.locator('a.ho-back')).toHaveCount(0);
  }
});
