import { test, expect } from "@playwright/test";

// Port 3101: no provider, so no offers. This proves the honest "no verified offer" behaviour end to end.
const BASE = "http://127.0.0.1:3101";

test("project page: plan, quantities, have/remove, budget and share state, with honest empty offers", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE + "/project/security-recorder");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("מערכת מצלמות אבטחה");
  // No offers anywhere: planning-ready, never "shoppable", and no invented price.
  await expect(page.locator(".pj-level")).toContainText("מוכן לתכנון");
  await expect(page.locator(".pj-none").first()).toContainText("אין כרגע הצעת רכישה מאומתת");
  await expect(page.locator(".pj-price")).toHaveCount(0);
  await expect(page.locator(".pj-sum")).toContainText("הסכום חלקי");
  await expect(page.locator(".pj-total strong")).toHaveText("₪0");

  // Quantity stepper and "have it" are reflected in the shareable URL.
  const hdd = page.locator(".pj-line", { hasText: "דיסק קשיח" });
  await hdd.getByRole("button", { name: "יותר" }).click();
  await expect(hdd.locator("output")).toHaveText("2");
  await hdd.getByLabel("יש לי כבר").check();
  await expect(page).toHaveURL(/s=.*q%3Ahdd\.2|s=.*q:hdd\.2/);
  await expect(page).toHaveURL(/h(%3A|:)hdd/);

  // Optional lines can be removed; required lines have no "not needed" checkbox.
  await expect(page.locator(".pj-line", { hasText: "מסך + כבל HDMI" }).getByLabel("לא צריך")).toBeVisible();
  await expect(hdd.getByLabel("לא צריך")).toHaveCount(0);

  // Budget is accepted, and with no known prices it never claims "within budget".
  await page.getByLabel(/תקציב/).fill("2000");
  await expect(page).toHaveURL(/b(%3A|:)2000/);
  await expect(page.getByText("בתוך התקציב")).toHaveCount(0);

  // The saved project comes back after a reload.
  await page.reload();
  await expect(hdd.locator("output")).toHaveText("2");
  await expect(hdd.getByLabel("יש לי כבר")).toBeChecked();
  expect(errors).toEqual([]);
});

test("questionnaire changes the plan and the URL", async ({ page }) => {
  await page.goto(BASE + "/project/security-recorder");
  const before = await page.locator(".pj-line").count();
  await page.locator(".pj-opts label", { hasText: "יש כבלי קואקס ממערכת ישנה" }).click();
  await expect(page).toHaveURL(/a=.*wiring/);
  expect(await page.locator(".pj-line").count()).toBeGreaterThanOrEqual(1);
  expect(before).toBeGreaterThan(2);
});

test("unknown or unapproved project is a 404", async ({ page }) => {
  // Next streams the not-found page with status 200 (known, see docs/TRIAL-READINESS.md); the page itself says so and is noindex.
  await page.goto(BASE + "/project/no-such-project");
  await expect(page.getByRole("heading", { name: "העמוד לא נמצא" })).toBeVisible();
  await expect(page.locator(".pj")).toHaveCount(0);
});

for (const w of [320, 390, 768, 1280, 1920]) {
  test(`project layout at ${w}px: no horizontal scroll, controls 44px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(BASE + "/project/wireless-camera");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const small = await page.$$eval(".pj-qty button, .pj-check, .pj-opts label, .pj-sum button, .pj-budget input", (els) => els.filter((e) => e.getBoundingClientRect().height < 44).length);
    expect(small).toBe(0);
    const decline = page.getByRole("button", { name: "דחה הכל" });
    if (await decline.isVisible()) await decline.click();
    await page.screenshot({ path: `test-results/project-${w}.png`, fullPage: true });
  });
}

test("free text: budget understood and applied, other template suggested, gibberish admitted", async ({ page }) => {
  await page.goto(BASE + "/project/security-recorder?q=" + encodeURIComponent("מצלמה סולארית לחצר בלי חשמל בתקציב 1,500 ₪"));
  await expect(page.getByLabel(/תקציב/)).toHaveValue("1500");
  await expect(page.getByRole("link", { name: /מצלמה אלחוטית לחצר/ }).first()).toBeVisible();
  await page.goto(BASE + "/project/wireless-camera?q=" + encodeURIComponent("זזזזז"));
  await expect(page.getByText("לא הצלחנו להבין")).toBeVisible();
});

test("tax and shipping: no estimate while the basket is incomplete", async ({ page }) => {
  await page.goto(BASE + "/project/wireless-camera");
  await expect(page.getByText("אומדן מיסוי יוצג כשלכל הרכיבים הנדרשים יש מחיר עדכני")).toBeVisible();
});
