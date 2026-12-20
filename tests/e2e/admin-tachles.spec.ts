import { test, expect, type BrowserContext } from "@playwright/test";
import { encode } from "next-auth/jwt";
// Port 3105: fixture provider + fixture Supabase (pglite running the real migrations). TEST FIXTURE data.
const BASE = "http://127.0.0.1:3105";
test.describe.configure({ mode: "serial" });
async function asAdmin(context: BrowserContext) {
  const value = await encode({ secret: process.env.DEALPILOT_QA_SECRET!, token: { name: "QA administrator", email: "qa@example.invalid", adminGithubId: "123" }, maxAge: 600 });
  await context.addCookies([{ name: "next-auth.session-token", value, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
}

test("anonymous visitors cannot reach the admin APIs or pages", async ({ request, page }) => {
  const r = await request.post(BASE + "/api/admin/specs", { data: { action: "save" }, headers: { origin: BASE } });
  expect([401, 403]).toContain(r.status());
  await page.goto(BASE + "/admin/tachles");
  await expect(page.getByRole("heading", { name: "מרכז הניהול של ״מה שווה״" })).toHaveCount(0);
});

test("anonymous counters: allow-listed events only, then visible in the hub", async ({ request, context, page }) => {
  const h = { origin: BASE, "sec-fetch-site": "same-origin", "content-type": "text/plain" };
  for (const body of [{ engine: "check", event: "check_started" }, { engine: "project", event: "project_started", template: "wireless-camera" }, { engine: "check", event: "DROP TABLE" }, { engine: "x", event: "search" }])
    expect((await request.post(BASE + "/api/track", { data: JSON.stringify(body), headers: h })).status()).toBe(204);
  expect((await request.post(BASE + "/api/track", { data: JSON.stringify({ engine: "check", event: "check_started" }), headers: { "content-type": "text/plain" } })).status()).toBe(204); // cross-site: ignored
  await asAdmin(context);
  await page.goto(BASE + "/admin/tachles");
  await expect(page.getByRole("heading", { name: "מרכז הניהול של ״מה שווה״" })).toBeVisible();
  await expect(page.getByText("התחלת בדיקה: 1")).toBeVisible();
  await expect(page.getByText("התחלת פרויקט: 1")).toBeVisible();
  await expect(page.getByText("DROP TABLE")).toHaveCount(0);
  await expect(page.getByText("רכישות ועמלות מאומתות: לא ידוע")).toBeVisible();
});

test("specs admin: unverified save, no verify without source, verify with source, history rules", async ({ context, page }) => {
  await asAdmin(context);
  const post = (data: unknown) => page.request.post(BASE + "/api/admin/specs", { data, headers: { origin: BASE } });
  const bad = await post({ action: "save", category: "camera-wireless", manufacturer: "Acme", model: "C1", attrs: { power: "plasma" } });
  expect(bad.status()).toBe(400); expect((await bad.json()).code).toBe("INVALID_ATTRS");
  const unknown = await post({ action: "save", category: "camera-wireless", manufacturer: "Acme", model: "C1", attrs: { invented: 1 } });
  expect((await unknown.json()).code).toBe("INVALID_ATTRS");
  const ok = await post({ action: "save", category: "camera-wireless", manufacturer: "Acme", model: "C1", attrs: { power: "solar", resolution_mp: 4 } });
  expect(ok.status()).toBe(200); const { id } = await ok.json();
  expect((await (await post({ action: "decide", id, decision: "verify" })).json()).code).toBe("SOURCE_REQUIRED");
  expect((await (await post({ action: "decide", id, decision: "verify", source_url: "http://x.test/a", source_kind: "manufacturer" })).json()).code).toBe("INVALID_SOURCE_URL");
  await page.goto(BASE + "/admin/specs");
  await expect(page.getByText("Acme C1").first()).toBeVisible();
  await expect(page.getByText(/חסר:/).first()).toBeVisible();
  expect((await post({ action: "decide", id, decision: "verify", source_url: "https://example.com/spec", source_kind: "manufacturer" })).status()).toBe(200);
  await page.reload();
  await expect(page.getByText(/מאומת: 1/)).toBeVisible();
  const edit = await post({ action: "save", id, category: "camera-wireless", manufacturer: "Acme", model: "C1", attrs: { power: "solar", resolution_mp: 5 } });
  expect(edit.status()).toBe(200);
  await page.reload();
  await expect(page.getByText(/ממתין לאימות: 1/)).toBeVisible(); // an edit sends it back to unverified
});
