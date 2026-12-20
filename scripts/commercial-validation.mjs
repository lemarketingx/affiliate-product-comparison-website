// Commercial validation harness for the 20 customer scenarios.
// Usage: BASE_URL=https://<preview> node --experimental-strip-types scripts/commercial-validation.mjs [--out docs/tachles-2/commercial-run.json]
// It opens each scenario in a real browser, follows the route TACHLES gives, and records what it can OBSERVE:
// a product was shown, it has a price and how old the page says it is, the image really loaded (naturalWidth > 0),
// the purchase link is a /go/ redirect to an allowed store host (checked WITHOUT following it), and the match level label.
// It never clicks a purchase, never follows an affiliate redirect, and writes nothing to any database.
// Questions a machine cannot judge (does it solve the problem, is it better than going to the store) are left "needs-human".
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { routeIntent } from "../lib/tachles/intent.ts";

const BASE = (process.env.BASE_URL || "").replace(/\/$/, "");
if (!BASE) { console.error("Set BASE_URL (a PREVIEW url, never production)."); process.exit(2); }
const out = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : null;
const demo = process.env.EXPECT_DEMO === "1";
const scenarios = JSON.parse(await readFile(new URL("../tests/fixtures/scenarios.json", import.meta.url), "utf8"));
const STORE_HOSTS = /(^|\.)(aliexpress\.com|ksp\.co\.il|s\.click\.aliexpress\.com)$/;

const browser = await chromium.launch({ executablePath: process.env.DEALPILOT_CHROMIUM_PATH || undefined });
const results = [];
for (const [i, s] of scenarios.entries()) {
  const ctx = await browser.newContext({ locale: "he-IL" });
  const page = await ctx.newPage();
  const r = { n: i + 1, q: s.q, engine: s.engine, checks: {}, notes: [] };
  const put = (k, v, note) => { r.checks[k] = v; if (note) r.notes.push(k + ": " + note); };
  try {
    // 1. the route TACHLES gives for the sentence (the same pure router the site uses)
    const route = routeIntent(s.q);
    r.route = route.href;
    await page.goto(BASE + route.href, { waitUntil: "networkidle" });
    // 2. products shown: the container of the first purchase or product link on the page
    const link = page.locator('a[href*="/go/"], a[href^="/products/"]').first();
    const count = await link.count();
    put("product_found", count > 0 ? "pass" : "fail", count ? route.engine + " page shows products" : "no product link on " + route.href);
    const cardOf = (l) => l.locator("xpath=ancestor::*[self::article or self::li or contains(@class,'fit-card')][1]");
    const cards = { count: async () => count, first: () => cardOf(link) };
    if (count) {
      const first = cards.first();
      // 3. price shown and its freshness text
      const text = (await first.innerText()).replace(/\s+/g, " ");
      put("price_shown", /₪|\$|US\$/.test(text) ? "pass" : "fail");
      const fresh = /נבדק[^.]{0,40}/.exec(text)?.[0] ?? null;
      put("price_current", fresh ? (/(יום|ימים|שבוע)/.test(fresh) ? "fail" : "pass") : "unknown", fresh ?? "no freshness text on the card");
      // 4. image really loaded
      const img = first.locator("img").first();
      if (await img.count()) {
        await img.scrollIntoViewIfNeeded().catch(() => {});
        await page.waitForTimeout(800);
        const ok = await img.evaluate((el) => el.complete && el.naturalWidth > 0);
        put("image_loaded", ok ? "pass" : "fail");
      } else put("image_loaded", "fail", "no image element");
      // 5. purchase link (not followed)
      const buy = first.locator('a[href^="/go/"]').first();
      if (await buy.count()) {
        const href = await buy.getAttribute("href");
        const res = await ctx.request.get(BASE + href, { maxRedirects: 0 }).catch(() => null);
        const loc = res?.headers()["location"];
        let host = null; try { host = loc ? new URL(loc).host : null; } catch { /* relative or invalid */ }
        put("purchase_link", res && res.status() >= 300 && res.status() < 400 && host && STORE_HOSTS.test(host) ? "pass" : demo && res?.status() === 200 ? "demo-page" : "fail", host ?? "status " + res?.status());
      } else put("purchase_link", "unknown", "no purchase link on the first card (details page first)");
      // 6. match level wording: seller's claim must never read as verified
      const verified = /מאומת/.test(text), seller = /הצהרת המוכר|לפי המוכר/.test(text);
      put("match_level", verified && seller ? "fail" : verified ? "verified-by-label" : seller ? "seller-claim" : "word-match-or-none", verified && seller ? "both labels on one card" : null);
    }
    // not measurable by a machine
    for (const k of ["spec_reliable", "price_matches_selected_variant", "solves_the_problem", "advantage_over_store_direct"]) put(k, "needs-human");
    put("product_available", "unknown", "stock is not exposed by the providers used");
  } catch (e) { put("run", "error", String(e).slice(0, 120)); }
  await ctx.close();
  results.push(r);
  console.log(String(r.n).padStart(2), r.q.slice(0, 36).padEnd(36), JSON.stringify(Object.fromEntries(Object.entries(r.checks).filter(([k]) => ["product_found", "price_shown", "price_current", "image_loaded", "purchase_link"].includes(k)))));
}
await browser.close();
const summary = { base: BASE, ranAt: new Date().toISOString(), demo, results };
if (out) await writeFile(out, JSON.stringify(summary, null, 1));
const bad = results.filter((r) => Object.values(r.checks).includes("fail") || Object.values(r.checks).includes("error")).length;
console.log(`\n${results.length} scenarios, ${bad} with a failed check. needs-human / unknown items are NOT passes.${demo ? " DEMO DATA: not a commercial result." : ""}`);
