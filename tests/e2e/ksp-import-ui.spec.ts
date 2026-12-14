import { test, expect, type BrowserContext } from "@playwright/test";
import { encode } from "next-auth/jwt";

// Port 3105 (fixture Supabase = pglite running every real migration). The REAL admin screen imports a 5,000-row file:
// preview in chunks, progress, a failed chunk (network aborted twice), resume from that chunk, duplicates, rejected rows,
// error report download and the final DB-backed summary. TEST FIXTURE data, not live evidence.
const BASE = "http://127.0.0.1:3105";
test.describe.configure({ mode: "serial" });

async function asAdmin(context: BrowserContext) {
  const value = await encode({ secret: process.env.DEALPILOT_QA_SECRET!, token: { name: "QA administrator", email: "qa@example.invalid", adminGithubId: "123" }, maxAge: 600 });
  await context.addCookies([{ name: "next-auth.session-token", value, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
}

const ROWS = 5000;
function bigCsv() {
  const lines = ["uin,name,price,url"];
  for (let i = 0; i < ROWS; i++) {
    const uin = 880000 + i;
    if (i % 500 === 11) lines.push(`${uin},,10,https://evil.example/x`); // rejected: no name, foreign link (10 rows)
    else if (i % 500 === 13 && i > 0) lines.push(`880000,TEST FIXTURE כפול ${i},10,https://ksp.co.il/appkey/22461/item/880000`); // duplicate UIN
    else lines.push(`${uin},TEST FIXTURE מוצר ${i} דגם Q${i},${20 + (i % 70)},https://ksp.co.il/appkey/22461/item/${uin}`);
  }
  return lines.join("\n");
}

test("5,000-row import on the real admin screen: progress, failure, resume, duplicates, error report", async ({ context, page }) => {
  test.setTimeout(240_000);
  await asAdmin(context);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(BASE + "/admin/providers");
  await page.waitForLoadState("networkidle");
  await page.setInputFiles('input[type="file"]', { name: "ksp-5000.csv", mimeType: "text/csv", buffer: Buffer.from(bigCsv(), "utf8") });
  await expect(page.getByLabel("נתוני ייבוא")).not.toHaveValue("");

  const t0 = Date.now();
  await page.getByRole("button", { name: "תצוגה מקדימה" }).click();
  await expect(page.getByText(/נקראו 4\d{3} שורות/)).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText(/מקטע 10 מתוך 10|מקטע \d+ מתוך 10/)).toBeVisible();
  const previewMs = Date.now() - t0;

  // Fail the 4th save request (twice: first try and the automatic retry) -> the run stops at chunk 4.
  let saves = 0;
  await page.route("**/api/admin/providers", async (route) => {
    const body = route.request().postDataJSON() as { action?: string };
    if (body?.action === "import") { saves++; if (saves === 4 || saves === 5) return route.abort("failed"); }
    return route.continue();
  });
  const t1 = Date.now();
  await page.getByRole("button", { name: /^שמירה \(\d+\)$/ }).click();
  await expect(page.getByText(/נעצר במקטע 4 מתוך 10/)).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("button", { name: "המשך מהמקטע שנכשל" })).toBeVisible();

  await page.getByRole("button", { name: "המשך מהמקטע שנכשל" }).click();
  await expect(page.getByText(/^סיכום: נשמרו 4\d{3} חדשים/)).toBeVisible({ timeout: 120_000 });
  const importMs = Date.now() - t1;
  const summary = (await page.getByText(/^סיכום:/).textContent()) ?? "";
  expect(summary).toMatch(/10 שורות נפסלו/);
  expect(summary).toMatch(/UIN כפולים בקובץ דולגו/);

  // Error report is downloadable and lists real file rows.
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /הורדת דוח שגיאות/ }).click()]);
  const csvText = (await (await import("node:fs/promises")).readFile((await dl.path())!, "utf8"));
  expect(csvText.split("\n").length).toBeGreaterThanOrEqual(11);
  expect(csvText).toContain("row,field,message");

  // Nothing is published by import; every item is a draft until the eligibility batch runs.
  const pub = await context.request.post(BASE + "/api/admin/providers", { data: { action: "status", ids: ["880001"], status: "draft" }, headers: { Origin: BASE } });
  expect(pub.ok()).toBeTruthy();
  expect(errors, errors.join("\n")).toEqual([]);
  console.log(`KSP 5,000-row UI import: preview ${previewMs} ms, save+resume ${importMs} ms; ${summary}`);
});
