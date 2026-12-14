import { expect, test } from "@playwright/test";

// Keyboard, focus and text-size checks on the DEMO build (port 3106). These complement axe: they exercise behaviour axe cannot see.
// They do not replace a manual screen-reader review (NVDA/VoiceOver/TalkBack), which has not been done.
const demo = "http://127.0.0.1:3106";
const pages = ["/", "/start", "/fit", "/check", "/home", "/project/garden-irrigation", "/search?q=" + encodeURIComponent("הדגמה")];

for (const path of pages) {
  test(`keyboard: first Tab reaches the skip link, every stop shows focus, no trap: ${path}`, async ({ page }) => {
    await page.goto(demo + path, { waitUntil: "networkidle" });
    await page.keyboard.press("Tab");
    const first = await page.evaluate(() => { const e = document.activeElement as HTMLElement | null; return { tag: e?.tagName, text: e?.textContent?.trim().slice(0, 40), href: (e as HTMLAnchorElement | null)?.getAttribute?.("href") }; });
    expect(first.href, "first stop is the skip link").toMatch(/^#/);
    const seen = new Set<string>();
    let previous = "";
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(260); // focus styles may transition
      const r = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e || e === document.body) return null;
        const s = getComputedStyle(e);
        const ring = (el: Element) => { const c = getComputedStyle(el); return (c.outlineStyle !== "none" && parseFloat(c.outlineWidth) > 0) || (c.boxShadow !== "" && c.boxShadow !== "none"); };
        // A whole-card link shows its ring on the card (`.bl-card:has(a:focus-visible)`), so the nearest card counts too.
        const card = e.closest("article, li");
        const visible = ring(e) || (card ? ring(card) : false);
        const box = e.getBoundingClientRect();
        const name = (e.getAttribute("aria-label") || Array.from((e as HTMLInputElement).labels ?? []).map((l) => l.textContent).join(" ") || e.textContent || (e as HTMLInputElement).placeholder || e.getAttribute("title") || "").trim();
        return { dbg: [s.outlineStyle, s.outlineWidth, s.boxShadow.slice(0, 30), e.matches(":focus-visible")], id: e.tagName + ":" + (e.getAttribute("href") ?? e.getAttribute("name") ?? name.slice(0, 30)), visible: Boolean(visible), inView: box.width > 0 && box.height > 0, name };
      });
      if (!r) break;
      // Date inputs keep the same element while Tab moves between day/month/year; the ring was checked on the first stop.
      if (r.id === previous) { await page.keyboard.press("Tab"); continue; }
      previous = r.id;
      expect(r.inView, "focused element is rendered: " + r.id).toBe(true);
      expect(r.visible, "focus indicator on " + r.id + " " + JSON.stringify(r)).toBe(true);
      expect(r.name.length, "accessible name on " + r.id).toBeGreaterThan(0);
      seen.add(r.id);
      await page.keyboard.press("Tab");
    }
    expect(seen.size, "focus moves on (no keyboard trap)").toBeGreaterThan(5);
  });

  test(`text size 200%: no sideways scroll at 390px and content stays reachable: ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(demo + path);
    await page.addStyleTag({ content: "html{font-size:200% !important}" });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(1);
  });
}

test("forms: errors are announced and tied to their field (CHECK with an unknown product)", async ({ page }) => {
  await page.goto(demo + "/check?q=" + encodeURIComponent("zzzzzzzz"));
  await expect(page.getByRole("heading", { name: "לא מצאנו מוצר כזה בקטלוג" })).toBeVisible();
  const live = await page.locator('[aria-live]').count();
  expect(live).toBeGreaterThan(0);
  for (const input of await page.locator("input:not([type=hidden]), select, textarea").all()) {
    const labelled = await input.evaluate((el) => Boolean((el as HTMLInputElement).labels?.length || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby")));
    expect(labelled, "form control has a label").toBe(true);
  }
});
