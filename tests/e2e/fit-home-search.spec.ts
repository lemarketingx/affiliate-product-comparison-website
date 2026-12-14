import { test, expect } from "@playwright/test";

test("the natural-language search is above the fold on mobile; keyboard selection in the model search reaches the exact model", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.route("**/api/fit/event", (route) => route.fulfill({ status: 204 }));
  await page.addInitScript(() => localStorage.setItem("dealpilot_analytics_choice_v2", "no"));
  await page.goto("/");
  await expect(page.getByRole("textbox", { name: "מה אתם רוצים לעשות?" })).toBeInViewport();
  await expect(page.getByRole("search")).toHaveCount(2); // natural-language search and the catalog/model search
  const search = page.getByRole("combobox", { name: "חיפוש בכל המוצרים" });
  await expect(page.getByRole("navigation", { name: "דגמים פופולריים" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "ניווט ראשי" }).getByRole("link", { name: "כל המוצרים" })).toBeInViewport();
  await expect(page.locator(".fit-home-nav summary")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await search.scrollIntoViewIfNeeded();
  await search.fill("דרימי X40");
  await expect(page.getByRole("listbox", { name: "תוצאות מקדימות לחיפוש" }).getByRole("option", { name: /Dreame X40 Ultra.*אביזרים לדגם/ })).toBeVisible();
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
  expect(header.match(/<a /g)).toHaveLength(6);
  expect(header).toContain('href="/deals"');
  expect(header).toContain('href="/fit"');
  expect(header).not.toContain("<summary");
});

test("a distinct parts finder supports photos and the complete model list without typing", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/fit/event", (route) => route.fulfill({ status: 204 }));
  await page.addInitScript(() => localStorage.setItem("dealpilot_analytics_choice_v2", "no"));
  await page.goto("/");
  const finder = page.getByRole("region", { name: "איזה שואב יש לכם בבית?" });
  await finder.scrollIntoViewIfNeeded();
  await expect(finder.getByText("חלקי חילוף ואביזרים לשואבים")).toBeInViewport();
  await expect(page.getByRole("search")).toHaveCount(2);
  await finder.getByRole("link", { name: "Dreame X40 Ultra" }).click();
  await expect(page).toHaveURL(/\/fit\/dreame\/x40-ultra$/);
  await page.goto("/");
  await finder.getByText("לא רואים את שלכם? כל הדגמים", { exact: true }).click();
  await finder.getByLabel("בחרו דגם מהרשימה").selectOption("roborock/q10-s5-plus");
  await finder.getByRole("button", { name: "הצג אביזרים" }).click();
  await expect(page).toHaveURL(/\/fit\/roborock\/q10-s5-plus$/);
});

test("live preview returns actual products from both stored catalogs before submit", async ({ browser, request }) => {
  const base = "http://127.0.0.1:3105";
  const response = await request.get(base + "/api/search/suggestions?q=base");
  expect(response.ok()).toBeTruthy();
  const { products } = await response.json();
  // Other specs share this fixture database and add many "Baseus" imports, so a generic query cannot promise which
  // AliExpress rows fill the four slots. Assert what is stable: both catalogs contribute, and a specific query finds the exact row.
  expect(products).toEqual(expect.arrayContaining([
    { id: "79221", title: expect.stringContaining("מטען Baseus לבדיקת חיפוש ישראל"), provider: "ksp" },
    expect.objectContaining({ provider: "aliexpress", title: expect.stringContaining("Baseus") }),
  ]));
  const exact = await (await request.get(base + "/api/search/suggestions?q=" + encodeURIComponent("baseus היסטוריית"))).json();
  expect(exact.products).toEqual(expect.arrayContaining([
    { id: "1005000000888", title: expect.stringContaining("היסטוריית מחיר"), provider: "aliexpress" },
  ]));
  expect(products.some((item: { id: string }) => item.id === "79222")).toBe(false);
  expect(products.length).toBeLessThanOrEqual(4);
  expect(await (await request.get(base + "/api/search/suggestions?q=" + encodeURIComponent("!(): *"))).json()).toEqual({ products: [] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem("dealpilot_analytics_choice_v2", "no"));
    await page.goto(base);
    const field = page.getByRole("combobox", { name: "חיפוש בכל המוצרים" });
    await field.fill("base");
    const preview = page.getByRole("listbox", { name: "תוצאות מקדימות לחיפוש" });
    await expect(preview.getByRole("option", { name: /חיפוש ישראל.*KSP/ })).toHaveAttribute("href", "/products/ksp/79221?via=search");
    await expect(page).toHaveURL(base + "/");
    // Narrow the query: with other specs' imports in the shared fixture database "base" alone does not guarantee this row in 4 slots.
    await field.fill("baseus היסטוריית");
    const ali = preview.getByRole("option", { name: /היסטוריית מחיר/ });
    await expect(ali).toHaveAttribute("href", "/products/1005000000888");
    await ali.tap();
    await expect(page).toHaveURL(/\/products\/1005000000888$/);
  } finally { await context.close(); }
});

test("a late response cannot replace the preview for the latest query", async ({ page }) => {
  await page.route("**/api/search/suggestions?*", async (route) => {
    const q = new URL(route.request().url()).searchParams.get("q");
    if (q === "old") await new Promise((resolve) => setTimeout(resolve, 450));
    await route.fulfill({ json: { products: [{ id: q === "old" ? "12345" : "54321", title: "Preview " + q, provider: "aliexpress" }] } });
  });
  await page.goto("/");
  const input = page.getByRole("combobox", { name: "חיפוש בכל המוצרים" });
  const requested = page.waitForRequest((r) => r.url().endsWith("?q=old"));
  await input.fill("old");
  await requested;
  await input.fill("new");
  await expect(page.getByRole("option", { name: /Preview new/ })).toBeVisible();
  await expect(page.getByRole("option", { name: /Preview old/ })).toHaveCount(0);
  await input.press("Escape");
  await expect(input).toHaveAttribute("aria-expanded", "false");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=new/);
});

test("the search result opens a KSP product brief before any affiliate link and matches the same barcode automatically", async ({ page }) => {
  const base = "http://127.0.0.1:3105";
  const outbound: string[] = [];
  await page.route("**/go/ksp/**", (route) => { outbound.push(route.request().url()); return route.abort(); });
  await page.addInitScript(() => localStorage.setItem("dealpilot_analytics_choice_v2", "no"));
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(base);
  await page.getByRole("combobox", { name: "חיפוש בכל המוצרים" }).fill("base");
  await page.getByRole("option", { name: /חיפוש ישראל.*KSP/ }).click();
  await expect(page).toHaveURL(/\/products\/ksp\/79221\?via=search$/);
  expect(outbound).toHaveLength(0);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("מטען Baseus");
  await expect(page.getByRole("heading", { name: "שלושה דברים לבדוק לפני שקונים" })).toBeVisible();
  await expect(page.getByRole("link", { name: "בדיקת מחיר ומלאי ב־KSP" })).toHaveAttribute("href", "/go/ksp/79221?placement=search");
  const offers = page.getByRole("region", { name: "הצעות מהקטלוג" });
  await expect(offers.getByText(/ההצעות חולקות ברקוד/)).toBeVisible();
  await expect(offers.locator(".t-offer-lines li")).toHaveCount(2);
  await expect(offers.getByRole("link", { name: "לפרטי ההצעה" })).toHaveAttribute("href", "/products/1005000000888");
  await expect(page.getByRole("textbox", { name: "מחיר סופי לאותו דגם בחנות אחרת (₪)" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("AliExpress shows matched local offers and leaves the import calculator and price history intact", async ({ page }) => {
  await page.goto("http://127.0.0.1:3105/products/1005000000888");
  await expect(page.getByRole("heading", { name: "שלושה דברים לבדוק לפני שקונים" })).toBeVisible();
  await expect(page.getByRole("link", { name: "היסטוריית מחיר" })).toBeVisible();
  const offers = page.getByRole("region", { name: "הצעות מהקטלוג" });
  await expect(offers.getByRole("link", { name: "לפרטי ההצעה" })).toHaveAttribute("href", "/products/ksp/79221");
  await expect(page.getByRole("textbox", { name: "מחיר סופי לאותו דגם בחנות אחרת (₪)" })).toHaveCount(0);
  await expect(page.getByRole("spinbutton", { name: /משלוח לישראל/ })).toBeVisible();
});

test("a similar product with no matching barcode never gets listed as another offer", async ({ page }) => {
  await page.goto("http://127.0.0.1:3105/products/1005000000777");
  const offers = page.getByRole("region", { name: "הצעות מהקטלוג" });
  await expect(offers.getByText(/לא מצאנו בקטלוג הצעה נוספת/)).toBeVisible();
  await expect(offers.locator(".t-offer-lines li")).toHaveCount(1);
  await expect(offers.getByRole("heading", { name: "אפשרויות דומות" })).toBeVisible();
  await expect(offers.getByText("אלו מוצרים מאותו סוג, לא הצעות לאותו דגם.")).toBeVisible();
});

test("a wide desktop keeps the product card wide and the store button readable", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.addInitScript(() => localStorage.setItem("dealpilot_analytics_choice_v2", "no"));
  await page.goto("http://127.0.0.1:3105/products/ksp/79221?via=deals");
  const cta = page.getByRole("link", { name: "בדיקת מחיר ומלאי ב־KSP" });
  await expect(cta).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(cta).toHaveCSS("background-color", "rgb(23, 63, 49)");
  expect((await page.locator(".t-product-hero").boundingBox())?.width).toBeGreaterThan(850);
  expect((await page.locator(".t-hero-info").boundingBox())?.width).toBeGreaterThan(340);
  await expect(cta).toBeInViewport();
});

test("one compact homepage banner leads to the three-model guide and then an internal product page", async ({ page, request }) => {
  const base = "http://127.0.0.1:3105";
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem("dealpilot_analytics_choice_v2", "no"));
  await page.route("**/api/view", (route) => route.fulfill({ status: 204 }));
  await page.route("**/go/**", (route) => route.abort());
  await page.goto(base);
  const banner = page.getByRole("link", { name: /מדריך: מצלמות דרך 70mai/ });
  await expect(banner).toContainText("השוואה בין הדגמים");
  const image = await request.get(base + "/media/featured/dashcam-night-v1.webp");
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toContain("image/webp");
  await banner.click();
  await expect(page).toHaveURL(/\/compare\/70mai-dash-cams$/);
  const models = page.getByRole("region", { name: "השוואת שלושה דגמים" });
  await expect(models.getByRole("article")).toHaveCount(3);
  await expect(models.getByRole("link", { name: "מפרט היצרן" })).toHaveCount(3);
  await expect(models.getByRole("link", { name: "לפרטי 70mai M310 Plus 2K" })).toBeVisible();
  await expect(models.getByText("אין כרגע הצעה לדגם הזה בקטלוג")).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await models.getByRole("link", { name: "לפרטי 70mai M310 Plus 2K" }).click();
  await expect(page).toHaveURL(/\/products\/1005007867161940\?via=70mai-guide$/);
  await expect(page.getByRole("link", { name: "בדיקת מחיר ב־AliExpress" })).toHaveAttribute("href", "/go/1005007867161940?source=catalog&placement=70mai-guide");
  expect(await (await request.get(base + "/sitemap.xml")).text()).toContain("/compare/70mai-dash-cams");
});
