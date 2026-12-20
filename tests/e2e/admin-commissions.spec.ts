import { test, expect, type BrowserContext } from "@playwright/test";
import { encode } from "next-auth/jwt";
// Port 3105: fixture Supabase (pglite running the real migrations). All rows below are TEST FIXTURE data, not revenue.
const BASE = "http://127.0.0.1:3105";
test.describe.configure({ mode: "serial" });
async function asAdmin(context: BrowserContext) {
  const value = await encode({ secret: process.env.DEALPILOT_QA_SECRET!, token: { name: "QA administrator", email: "qa@example.invalid", adminGithubId: "123" }, maxAge: 600 });
  await context.addCookies([{ name: "next-auth.session-token", value, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
}
const CSV = (rows: string) => Buffer.from("Order ID,Status,Commission,Currency,Order Date,Product ID\n" + rows);

test("anonymous visitors cannot use the commission API", async ({ request }) => {
  const r = await request.post(BASE + "/api/admin/commissions", { multipart: { action: "preview" }, headers: { origin: BASE } });
  expect([401, 403]).toContain(r.status());
});

test("preview, validation, save, re-import is idempotent, cancellation recorded, dashboard", async ({ context, page }) => {
  await asAdmin(context);
  const post = (action: string, bytes: Buffer, extra: Record<string, string> = {}) =>
    page.request.post(BASE + "/api/admin/commissions", { headers: { origin: BASE }, multipart: { action, provider: "aliexpress", file: { name: "r.csv", mimeType: "text/csv", buffer: bytes }, ...extra } });
  const file1 = CSV("T1,approved,5.50,USD,2026-12-01,1005001\nT2,pending,3.00,USD,2026-12-02,\nT2,pending,3.10,USD,2026-12-02,\nBAD ID!,paid,1,USD,2026-12-01,\n");
  const pv = await (await post("preview", file1)).json();
  expect(pv.counts).toMatchObject({ valid: 2, rejected: 1, duplicatesInFile: 1, existing: 0 });
  expect(pv.usdRows).toBe(2);
  expect((await post("preview", Buffer.from(""))).status()).toBe(400);
  expect((await (await post("preview", Buffer.from("a"), {})).json()).code ?? "").toBeDefined();
  const bad = await post("import", file1, { fx: JSON.stringify({ rate: 3.6, source: "", date: "2026-12-01" }) });
  expect((await bad.json()).code).toBe("INVALID_FX");
  const saved = await (await post("import", file1, { fx: JSON.stringify({ rate: 3.6, source: "Bank of Israel", date: "2026-12-01" }) })).json();
  expect(saved.result).toMatchObject({ created: 2, updated: 0, unchanged: 0 });
  const again = await (await post("import", file1)).json();
  expect(again.result).toMatchObject({ created: 0, unchanged: 2 });
  const file2 = CSV("T1,canceled,5.50,USD,2026-12-01,1005001\n");
  expect((await (await post("import", file2)).json()).result.updated).toBe(1);

  await page.goto(BASE + "/admin/commissions");
  await expect(page.getByRole("heading", { name: "ייבוא עמלות והכנסות" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "היסטוריית ייבוא" })).toBeVisible();
  await expect(page.getByText("בוטלו אחרי ששולמו: 1")).toBeVisible();
  await expect(page.getByText("רמז, לא הוכחה לשיוך")).toBeVisible();
});

test("admin UI: choose a file, see mapping and preview, save", async ({ context, page }) => {
  await asAdmin(context);
  await page.goto(BASE + "/admin/commissions");
  await page.locator("select").first().selectOption("aliexpress");
  await page.locator('input[type=file]').setInputFiles({ name: "ui.csv", mimeType: "text/csv", buffer: CSV("U1,paid,2.00,USD,2026-12-03,\n") });
  await page.getByRole("button", { name: "תצוגה מקדימה" }).click();
  await expect(page.getByRole("heading", { name: "2. מיפוי עמודות" })).toBeVisible();
  await expect(page.getByText("שורות תקינות:")).toBeVisible();
  await expect(page.getByText("המרה לשקלים רק לפי שער מאומת")).toBeVisible();
  await page.getByRole("button", { name: /אישור ושמירה/ }).click();
  await expect(page.getByText(/נשמר: 1 חדשות/)).toBeVisible();
});
