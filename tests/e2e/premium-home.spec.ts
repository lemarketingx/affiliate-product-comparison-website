import { test, expect } from "@playwright/test";

test("the homepage browses real model photos by touch, arrows and exact links, without shelves", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("dealpilot_analytics_choice_v2", "no"));
  await page.route("**/api/fit/event", (route) => route.fulfill({ status: 204 }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto("/");
  const rail = page.getByRole("list", { name: "דגמים לבחירה לפי תמונה" });
  await rail.scrollIntoViewIfNeeded();
  await expect(rail).toBeInViewport();
  await expect(rail.getByRole("link")).toHaveCount(6);
  await expect.poll(() => rail.locator("img").evaluateAll((imgs) => imgs.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBeTruthy();
  const next = page.getByRole("button", { name: "לדגמים הבאים" });
  const previous = page.getByRole("button", { name: "לדגמים הקודמים" });
  await expect(previous).toBeDisabled();
  await next.click();
  await expect.poll(() => rail.evaluate((el) => Math.abs(el.scrollLeft))).toBeGreaterThan(0);
  await previous.click();
  await expect(previous).toBeDisabled();
  await expect(page.locator(".dpb-campaign,.dp-promotion-home,.sr-shelves,.dp-product")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await rail.getByRole("link", { name: "Dreame X40 Ultra", exact: true }).click();
  await expect(page).toHaveURL(/\/fit\/dreame\/x40-ultra$/);
});

test("all-model list opens the exact variant without typing", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("dealpilot_analytics_choice_v2", "no"));
  await page.route("**/api/fit/event", (route) => route.fulfill({ status: 204 }));
  await page.goto("/");
  const all = page.locator(".fit-all-models");
  await all.locator("summary").click();
  await all.getByRole("combobox", { name: "בחרו דגם מהרשימה" }).selectOption("roborock/q10-s5-plus");
  await all.getByRole("button", { name: "הצג אביזרים" }).click();
  await expect(page).toHaveURL(/\/fit\/roborock\/q10-s5-plus$/);
});
