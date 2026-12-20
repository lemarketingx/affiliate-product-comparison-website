import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
const BASE = "http://127.0.0.1:3101";
const scenarios: { q: string; engine: string; href: string }[] = JSON.parse(readFileSync("tests/fixtures/scenarios.json", "utf8"));

// End to end in a real browser: each request typed on /start lands on a page that answers or admits a limit.
for (const s of scenarios) {
  test("scenario: " + s.q, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(BASE + "/start");
    const reject = page.getByRole("button", { name: "דחה הכל" });
    if (await reject.count()) await reject.first().click(); // the fixed consent banner can cover the CTA at the bottom
    await page.locator("#st-q").fill(s.q);
    await page.locator(".st-form button").click();
    const cta = page.locator(".st-cta").first();
    await expect(cta).toBeVisible();
    const href = decodeURIComponent((await cta.getAttribute("href")) ?? "");
    expect(href.startsWith(decodeURIComponent(s.href)), href).toBe(true);
    // The sticky header and consent panel can sit over the CTA at some scroll positions; the link itself is what is under test.
    await cta.evaluate((el) => (el as HTMLElement).click());
    await expect(page.locator("main h1").first()).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/undefined|NaN|\[object/);
    expect(errors).toEqual([]);
  });
}
