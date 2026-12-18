import { expect, test } from "@playwright/test";
// Port 3105: fixture data (TEST FIXTURE, not live evidence).
const BASE = "http://127.0.0.1:3105";
test("FIT model page lists similar variants so models are not confused", async ({ page }) => {
  await page.goto(BASE + "/fit/roborock/s8");
  const sec = page.getByRole("region", { name: "גרסאות דומות: אל תתבלבלו" });
  await expect(sec).toBeVisible();
  await expect(sec.getByRole("link", { name: /S8 Pro Ultra/ })).toBeVisible();
});
test("an unknown part number does not redirect anywhere", async ({ page }) => {
  const res = await page.goto(BASE + "/fit?q=ZZZ-999-NOPE");
  expect(res?.url()).toContain("/fit?q=");
});
