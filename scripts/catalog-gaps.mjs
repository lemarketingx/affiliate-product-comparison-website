// Automatic catalog-gap list from PROJECT (preflight plans) and FIT (per-model demand vs evidence).
// Pure and offline: reads code + an optional counts file; makes NO provider or database call.
//   node --experimental-strip-types scripts/catalog-gaps.mjs [--counts counts.json] [--fit demand.json]
// counts.json: { "<english search phrase lowercased>": <published product titles matching> }
//   (produce it with a read-only SELECT on the catalog; see docs/tachles-2/36).
// fit demand.json: { "brand/model": <possible matches> }
import fs from "node:fs";
import { PRODUCT_TYPES } from "../lib/preflight/product-types.ts";
import { OFFICIAL_EVIDENCE } from "../lib/fit/evidence.ts";

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const counts = arg("--counts") ? JSON.parse(fs.readFileSync(arg("--counts"), "utf8")) : null;
const demand = arg("--fit") ? JSON.parse(fs.readFileSync(arg("--fit"), "utf8")) : null;

const rows = [];
for (const t of PRODUCT_TYPES) {
  for (const it of t.manifest ?? []) {
    if (!it.search || it.status === "in_box") continue;
    const key = it.search.toLowerCase();
    const n = counts ? (counts[key] ?? 0) : null;
    rows.push({ source: "PROJECT", type: t.id, item: it.id, status: it.status, search: it.search, published: n,
      gap: n === null ? "unknown" : n === 0 ? "missing" : n < 3 ? "thin" : "ok" });
  }
}
const covered = new Set(OFFICIAL_EVIDENCE.flatMap((e) => e.models));
const fit = demand ? Object.entries(demand).sort((a, b) => b[1] - a[1]).map(([model, n]) => ({
  source: "FIT", model, possibleMatches: n, officialEvidence: covered.has(model),
  gap: covered.has(model) ? "needs_sku_in_listing" : "needs_official_source" })) : [];

const prio = (r) => (r.gap === "missing" ? 0 : r.gap === "thin" ? 1 : 2) + (r.status === "required" ? 0 : 0.5);
rows.sort((a, b) => prio(a) - prio(b));
const out = { generatedAt: new Date().toISOString(), project: rows, fit };
if (process.argv.includes("--md")) {
  const l = ["| מקור | תבנית | רכיב | סטטוס | ביטוי חיפוש | מוצרים | פער |", "|---|---|---|---|---|---|---|"];
  for (const r of rows.filter((r) => r.gap !== "ok")) l.push(`| PROJECT | ${r.type} | ${r.item} | ${r.status} | ${r.search} | ${r.published ?? "?"} | ${r.gap} |`);
  console.log(l.join("\n"));
} else console.log(JSON.stringify(out, null, 1));
