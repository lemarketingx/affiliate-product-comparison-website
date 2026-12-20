import { expect, test } from "@playwright/test";

// DEMO PREVIEW (port 3106): synthetic data only, no secrets, no external services.
const demo = "http://127.0.0.1:3106";
test.use({ baseURL: demo });

test("every page says it is a demo and is never indexed", async ({ request }) => {
  for (const path of ["/", "/search?q=dashcam", "/fit", "/check", "/home", "/start"]) {
    const r = await request.get(path);
    expect(r.status(), path).toBe(200);
    expect(r.headers()["x-robots-tag"], path).toContain("noindex");
    const html = await r.text();
    expect(html, path).toContain('data-testid="demo-banner"');
    expect(html, path).toContain('name="robots" content="noindex');
    expect(html, path).not.toContain("google-site-verification");
  }
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toMatch(/Disallow: \/\s*$/m);
});

test("synthetic catalog is usable and every product is marked as demo", async ({ page }) => {
  await page.goto("/search?q=" + encodeURIComponent("מצלמת"));
  const cards = page.locator("article.bl-card");
  await expect(cards.first()).toBeVisible();
  for (const t of await cards.locator("h3").allTextContents()) expect(t).toContain("הדגמה ·");
});

test("the four engines open and FIT shows demo matches", async ({ page }) => {
  for (const path of ["/start", "/check", "/home"]) {
    await page.goto(path);
    await expect(page.getByTestId("demo-banner")).toBeVisible();
    await expect(page.locator("h1")).toBeVisible();
  }
  await page.goto("/fit/roborock");
  await expect(page.getByText("S8 Pro Ultra").first()).toBeVisible();
});

test("purchase links never leave the site and nothing is recorded", async ({ request }) => {
  const r = await request.get("/go/91000001", { maxRedirects: 0 });
  expect(r.status()).toBe(200);
  expect(await r.text()).toContain("זו סביבת הדגמה");
  for (const path of ["/go/ksp/99001", "/go/promotion/12345", "/go/b/12345"]) expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(200);
  const post = await request.post("/api/view", { data: { page: "/" } });
  expect(post.status()).toBe(202);
  expect(await post.json()).toEqual({ preview: true, recorded: false });
});

test("admin, admin API and cron are not available", async ({ request }) => {
  for (const path of ["/admin", "/admin/catalog", "/api/admin/catalog", "/api/cron/catalog?job=discover", "/api/dealpilot/products"])
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
});

test("pages make no requests to external hosts", async ({ page }) => {
  const external: string[] = [];
  page.on("request", (r) => { const u = new URL(r.url()); if (!["127.0.0.1", "localhost"].includes(u.hostname) && u.protocol.startsWith("http")) external.push(r.url()); });
  await page.addInitScript(() => localStorage.setItem("dealpilot_analytics_choice_v2", "declined"));
  for (const path of ["/", "/search?q=dashcam", "/fit/roborock", "/check", "/home"]) await page.goto(path);
  expect(external).toEqual([]);
});

test("search results explain why they appear, as search relevance and not as a fit claim", async ({ page }) => {
  await page.goto("/search?market=abroad&q=" + encodeURIComponent("הדגמה"));
  const why = page.getByTestId("relevance").first();
  await expect(why).toBeVisible();
  await expect(why).toContainText("למה זה מופיע");
  await expect(why).toContainText("תאימות טכנית נבדקת בנפרד");
  expect(await page.getByTestId("relevance").allTextContents().then((t) => t.join(" "))).not.toMatch(/מתאים ל|תואם ל/);
});
