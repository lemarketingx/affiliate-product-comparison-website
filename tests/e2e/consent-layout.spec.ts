import { test, expect } from "@playwright/test";

// Regression: the consent panel used to take 40-65% of a phone screen and covered page controls until answered.
for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1440, 900]]) {
  test(`consent panel stays compact and keeps all three choices visible at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const panel = page.locator(".dp-consent");
    await expect(panel).toBeVisible();
    const box = (await panel.boundingBox())!;
    expect(box.height / height, "panel height share of the viewport").toBeLessThanOrEqual(width < 400 ? 0.45 : 0.35);
    for (const name of ["אשר הכל", "דחה הכל", "שמירת הגדרות"]) {
      const button = panel.getByRole("button", { name });
      await expect(button).toBeInViewport({ ratio: 1 });
    }
    // Declining restores the page: the panel is gone and the search field is reachable without force.
    await panel.getByRole("button", { name: "דחה הכל" }).click();
    await expect(panel).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("dealpilot_analytics_choice_v2"))).toBe("no");
  });
}

test("the page's primary search can be used while the consent panel is still open (mobile)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".dp-consent")).toBeVisible();
  const field = page.getByRole("textbox", { name: "מה אתם רוצים לעשות?" });
  await field.click();
  await field.fill("roborock");
  await expect(field).toHaveValue("roborock");
});
