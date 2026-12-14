import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";

// Accessibility audit (axe-core 4.10) on the DEMO build (port 3106: synthetic data, no external hosts).
// Fails on serious and critical violations; moderate/minor are reported in the test output.
const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const demo = "http://127.0.0.1:3106";
const pages = ["/", "/search?q=" + encodeURIComponent("הדגמה"), "/fit", "/fit/roborock/s8", "/check", "/home", "/start", "/project/garden-irrigation", "/project/wireless-camera"];

for (const viewport of [{ w: 1280, h: 900 }, { w: 390, h: 844 }]) {
  for (const path of pages) {
    test(`axe: ${path} @${viewport.w}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.w, height: viewport.h });
      await page.goto(demo + path);
      await page.waitForTimeout(700); // entrance animations finish before contrast is measured
      await page.evaluate(axeSource);
      const result = await page.evaluate(async () => {
        // @ts-expect-error axe is injected above
        const r = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] });
        return r.violations.map((v: { id: string; impact: string; nodes: { target: unknown[] }[] }) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes[0]?.target, why: (v.nodes[0] as unknown as { any: { data: unknown }[] }).any?.[0]?.data }));
      });
      const serious = result.filter((v: { impact: string }) => v.impact === "serious" || v.impact === "critical");
      if (result.length) console.log(path, viewport.w, JSON.stringify(result));
      expect(serious, JSON.stringify(serious)).toEqual([]);
    });
  }
}
