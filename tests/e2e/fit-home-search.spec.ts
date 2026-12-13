import { test, expect } from "@playwright/test";

test("one search above the fold on mobile, keyboard selection reaches the exact model", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.route("**/api/fit/event", (route) => route.fulfill({ status: 204 }));
  await page.addInitScript(() => localStorage.setItem("dealpilot_analytics_choice_v2", "no"));
  await page.goto("/");
  const search = page.getByRole("combobox", { name: "חיפוש בכל המוצרים" });
  await expect(search).toBeInViewport();
  await expect(page.getByRole("search")).toHaveCount(1);
  await expect(page.locator(".fit-home-hero").getByRole("link")).toHaveCount(1); // Only the logo.
  await expect(page.getByRole("navigation", { name: "דגמים פופולריים" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "ניווט ראשי" }).getByRole("link", { name: "כל המוצרים" })).toBeInViewport();
  await expect(page.locator(".fit-home-nav summary")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await search.fill("דרימי X40");
  await expect(page.getByRole("listbox", { name: "דגמים שנמצאו" }).getByRole("option", { name: "Dreame X40 Ultra", exact: true })).toBeVisible();
  await search.press("ArrowDown");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/fit\/dreame\/x40-ultra$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Dreame X40 Ultra");
});

test("direct GET works without JavaScript, with an honest fallback for an unknown model", async ({ request }) => {
  const response = await request.get("/fit?q=roborock+q10+s5%2B", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toContain("/fit/roborock/q10-s5-plus");
  expect(await (await request.get("/fit?q=not-a-supported-model")).text()).toContain("לא נמצא דגם בשם הזה");
});

test("the primary homepage search is a general catalog search", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("dealpilot_analytics_choice_v2", "no"));
  await page.goto("/");
  const search = page.getByRole("combobox", { name: "חיפוש בכל המוצרים" });
  await search.fill("Baseus");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=Baseus/);
});

test("homepage navigation is already visible in the HTML before JavaScript", async ({ request }) => {
  const html = await (await request.get("/")).text();
  const header = html.match(/<header class="bl-header fit-home-nav">([\s\S]*?)<\/header>/)?.[1] ?? "";
  expect(header.match(/<a /g)).toHaveLength(9);
  expect(header).toContain('href="/deals?market=il"');
  expect(header).toContain('href="/fit"');
  expect(header).not.toContain("<summary");
});

test("a distinct parts finder supports photos and the complete model list without typing", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/fit/event", (route) => route.fulfill({ status: 204 }));
  await page.addInitScript(() => localStorage.setItem("dealpilot_analytics_choice_v2", "no"));
  await page.goto("/");
  const finder = page.getByRole("region", { name: "איזה שואב יש לכם בבית?" });
  await expect(finder.getByText("חלקי חילוף ואביזרים לשואבים")).toBeInViewport();
  await expect(page.getByRole("search")).toHaveCount(1);
  await finder.getByRole("link", { name: "Dreame X40 Ultra" }).click();
  await expect(page).toHaveURL(/\/fit\/dreame\/x40-ultra$/);
  await page.goto("/");
  await finder.getByText("לא רואים את שלכם? כל הדגמים", { exact: true }).click();
  await finder.getByLabel("בחרו דגם מהרשימה").selectOption("roborock/q10-s5-plus");
  await finder.getByRole("button", { name: "הצג אביזרים" }).click();
  await expect(page).toHaveURL(/\/fit\/roborock\/q10-s5-plus$/);
});
