import { test, expect } from "@playwright/test";
import { encode } from "next-auth/jwt";
test("public discovery navigation, filters and explicit unavailable catalog", async ({
  page,
}) => {
  await page.goto("/");
  // The one primary action on the homepage is now searching by vacuum model.
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("מחפשים מוצר? בודקים תכל׳ס.");
  await expect(
    page.getByRole("link", { name: "מרכז שליטה", exact: true }),
  ).toHaveCount(0);
  // The catalog is available from the compact menu.
  await page.locator(".fit-home-nav summary").click();
  await page.getByRole("navigation", { name: "ניווט נייד" })
    .getByRole("link", { name: "כל המוצרים", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/deals/);
  // Owner rule 2026-11-17: a category appears in navigation only when it holds verified
  // products. This server has no catalog, so no category tab is offered; "הכול" remains.
  const tabs = page.getByRole("navigation", { name: "קטגוריות" });
  await expect(tabs.getByRole("link")).toHaveCount(1);
  await expect(tabs.getByRole("link", { name: "הכול", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "מותגים לרכב", exact: true })).toHaveCount(0);
  await page.getByRole("combobox", { name: "סדר מוצרים" }).selectOption("orders");
  await expect(page).toHaveURL(/sort=orders/);
  await expect(page.getByRole("combobox", { name: "סדר מוצרים" })).toHaveValue("orders");
  await page
    .getByRole("textbox", { name: "סינון לפי שם מוצר" })
    .fill("unmatched");
  await page.getByRole("button", { name: "סינון", exact: true }).click();
  await expect(page.getByText("קצת סבלנות, הגילוי בדרך.")).toBeVisible();
  await page.getByRole("textbox", { name: "חיפוש מותגים ומוצרים" }).fill("organizer");
  await page.getByRole("banner").getByRole("button", { name: "חיפוש", exact: true }).click();
  await expect(page).toHaveURL(/search\?q=organizer/);
  await expect(
    page.getByRole("textbox", { name: "סינון לפי שם מוצר" }),
  ).toHaveValue("organizer");
  await page.getByRole("textbox", { name: "חיפוש מותגים ומוצרים" }).fill("kitchen");
  await page.getByRole("banner").getByRole("button", { name: "חיפוש", exact: true }).click();
  await expect(page).toHaveURL(/search\?q=kitchen/);
  await expect(page.getByRole("textbox", { name: "סינון לפי שם מוצר" })).toHaveValue("kitchen");
});
test("all admin routes and reports refuse unauthenticated access; diagnostic token is insufficient", async ({
  request,
}) => {
  for (const path of [
    "/admin",
    "/admin/dashboard",
    "/admin/products",
    "/admin/orders",
    "/admin/settings",
  ]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toMatch(/\/admin\/login$/);
  }
  for (const path of [
    "/api/admin/orders",
    "/api/dealpilot/products",
    "/api/dealpilot/stats",
  ]) {
    const response = await request.post(path, {
      headers: {
        "x-dealpilot-admin-token": "diagnostic-token-is-not-a-session",
      },
      data: {},
    });
    expect(response.status()).toBe(401);
  }
});
test("legacy mortgage paths and arbitrary redirect destinations are blocked", async ({
  request,
}) => {
  for (const path of [
    "/setup",
    "/join",
    "/api/portal",
    "/api/campaign",
    "/r/anything",
  ]) {
    expect((await request.get(path)).status()).toBe(404);
  }
  const redirect = await request.get("/go/12345?url=https://evil.test", {
    maxRedirects: 0,
  });
  expect(redirect.status()).toBe(404);
  expect(redirect.headers().location).toBeUndefined();
  const robots = await (await request.get("/robots.txt")).text();
  for (const path of ["/admin/", "/api/", "/go/", "/r/"]) {
    expect(robots).toContain("Disallow: " + path);
  }
});
test("verified local test session opens admin and unknown reporting stays unknown", async ({
  page,
  context,
  request,
}) => {
  const value = await encode({
    secret: process.env.DEALPILOT_QA_SECRET!,
    token: {
      name: "QA administrator",
      email: "qa@example.invalid",
      adminGithubId: "123",
    },
    maxAge: 600,
  });
  await context.addCookies([
    {
      name: "next-auth.session-token",
      value,
      domain: "127.0.0.1",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  await page.goto("/admin/dashboard");
  await expect(page.locator(".dp-consent")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "תמונה ברורה",
  );
  await page.getByRole("link", { name: "בדיקת מוצרים", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "הקטלוג אינו זמין כרגע" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "סטודיו תוכן", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "טיוטה שימושית, מתוך הנתונים." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "הזמנות ועמלות", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const report = await context.request.post("/api/admin/orders", {
    headers: { origin: "http://127.0.0.1:3101" },
    data: {
      startTime: "2026-01-01T00:00:00Z",
      endTime: "2026-01-01T12:00:00Z",
      status: "Payment Completed",
    },
  });
  expect(report.status()).toBe(200);
  expect((await report.json()).approvedCommission).toBeNull();
  const crossOrigin = await context.request.post("/api/admin/orders", {
    headers: { origin: "https://evil.test" },
    data: {},
  });
  expect(crossOrigin.status()).toBe(403);
  await page.getByRole("button", { name: "יציאה מהמערכת" }).click();
  await expect(page).toHaveURL(/\/admin\/login/);
  expect(
    (await request.get("/admin/dashboard", { maxRedirects: 0 })).status(),
  ).toBe(307);
});
test("tampered or revoked session cannot authorize admin", async ({
  context,
  page,
}) => {
  const value = await encode({
    secret: process.env.DEALPILOT_QA_SECRET!,
    token: { name: "removed", adminGithubId: "999" },
    maxAge: 600,
  });
  await context.addCookies([
    { name: "next-auth.session-token", value, domain: "127.0.0.1", path: "/" },
  ]);
  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/\/admin\/login/);
});
for (const width of [304, 320, 375, 412, 768, 1366, 1920]) {
  test("responsive RTL without overflow at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(await page.locator("html").getAttribute("dir")).toBe("rtl");
    if (width < 800) {
      await page.locator(".dp-mobile-menu summary").click();
      await expect(
        page.getByRole("navigation", { name: "ניווט נייד" }),
      ).toBeVisible();
    }
    await expect(page.getByRole("combobox", { name: "מוצר, מותג או דגם" })).toBeInViewport();
    await expect(page.locator("main h1")).toHaveCount(1);
  });
}


test("analytics consent is optional, persistent and off before opt-in", async ({ page }) => {
  const requests: string[] = [];
  await page.route("https://www.googletagmanager.com/**", async route => {
    requests.push(route.request().url());
    await route.fulfill({ status: 200, contentType: "application/javascript", body: "" });
  });
  await page.goto("/");
  const banner = page.locator(".dp-consent");
  await expect(banner).toBeVisible();
  expect(requests).toHaveLength(0);
  await banner.getByRole("button", { name: "דחה הכל" }).click();
  await expect(banner).toHaveCount(0);
  await page.reload();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("dealpilot_analytics_choice_v2"))).toBe("no");
  await expect(banner).toHaveCount(0);
  expect(requests).toHaveLength(0);
  await page.getByRole("button", { name: "העדפות מדידה" }).first().click();
  await banner.getByRole("button", { name: "אשר הכל" }).click();
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  await expect(banner).toHaveCount(0);
  await page.getByRole("button", { name: "העדפות מדידה" }).first().click();
  await banner.getByRole("button", { name: "דחה הכל" }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("dealpilot_analytics_choice_v2"))).toBe("no");
});

test("privacy settings save optional analytics choice without preselection", async ({ page }) => {
  await page.route("https://www.googletagmanager.com/**", route => route.fulfill({ status: 200, contentType: "application/javascript", body: "" }));
  await page.goto("/");
  const panel = page.locator(".dp-consent");
  await expect(panel).toBeVisible();
  await panel.getByText("הגדרות מתקדמות", { exact: true }).click();
  const checkbox = panel.getByRole("checkbox");
  await expect(checkbox).not.toBeChecked();
  await panel.getByRole("button", { name: "שמירת הגדרות" }).click();
  await expect(panel).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("dealpilot_analytics_choice_v2"))).toBe("no");
  await page.getByRole("button", { name: "העדפות מדידה" }).first().click();
  await panel.getByText("הגדרות מתקדמות", { exact: true }).click();
  await checkbox.check();
  await panel.getByRole("button", { name: "שמירת הגדרות" }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("dealpilot_analytics_choice_v2"))).toBe("yes");
});
