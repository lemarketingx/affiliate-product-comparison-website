// Automatic catalog-gap list from PROJECT (preflight plans) and FIT (per-model demand vs evidence).
// Pure and offline: reads code + an optional counts file; makes NO provider or database call.
//   node --experimental-strip-types scripts/catalog-gaps.mjs [--counts counts.json] [--fit demand.json]
// fit demand.json: { "brand/model": <possible matches> }
import fs from "node:fs";
import { PRODUCT_TYPES } from "../lib/preflight/product-types.ts";
import { OFFICIAL_EVIDENCE } from "../lib/fit/evidence.ts";

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const counts = arg("--counts") ? JSON.parse(fs.readFileSync(arg("--counts"), "utf8")) : null;
const demand = arg("--fit") ? JSON.parse(fs.readFileSync(arg("--fit"), "utf8")) : null;

// Gap = a plan component (required/recommended, bought separately) that has NO precise offer rule in a market:
//   AliExpress: LINE_MATCHERS (Hebrew/English title regexes); KSP: KSP_LINE_RULES (Hebrew name rules).
// counts.json (optional): { "<typeId>:<itemId>": { "aliexpress": n, "ksp": n } } measured with the SAME matchers (read-only).
import { LINE_MATCHERS } from "../lib/tachles/project.ts";
import { KSP_LINE_RULES } from "../lib/tachles/ksp-lines.ts";
const rows = [];
for (const t of PRODUCT_TYPES) {
  for (const it of t.manifest ?? []) {
    if (it.status === "in_box") continue;
    const key = t.id + ":" + it.id;
    const c = counts?.[key];
    const ali = !!LINE_MATCHERS[it.id], ksp = !!KSP_LINE_RULES[key];
    const gap = !ali && !ksp ? "no_rule" : c ? ((c.aliexpress ?? 0) + (c.ksp ?? 0) === 0 ? "rule_but_no_offer" : "covered") : "rule_unmeasured";
    rows.push({ source: "PROJECT", type: t.id, item: it.id, label: it.label, status: it.status, searchEn: it.search ?? null,
      aliexpressRule: ali, kspRule: ksp, counts: c ?? null, gap });
  }
}
const covered = new Set(OFFICIAL_EVIDENCE.flatMap((e) => e.models));
const fit = demand ? Object.entries(demand).sort((a, b) => b[1] - a[1]).map(([model, n]) => ({
  source: "FIT", model, possibleMatches: n, officialEvidence: covered.has(model),
  gap: covered.has(model) ? "needs_sku_in_listing" : "needs_official_source" })) : [];

const order = { no_rule: 0, rule_but_no_offer: 1, rule_unmeasured: 2, covered: 3 };
const prio = (r) => order[r.gap] + (r.status === "required" ? 0 : 0.5);
rows.sort((a, b) => prio(a) - prio(b));
const out = { generatedAt: new Date().toISOString(), project: rows, fit };
if (process.argv.includes("--md")) {
  const l = ["| תבנית | רכיב | סטטוס | AliExpress | KSP | פער | ביטוי גילוי (EN) |", "|---|---|---|---|---|---|---|"];
  for (const r of rows.filter((r) => r.gap !== "covered")) l.push(`| ${r.type} | ${r.item} (${r.label}) | ${r.status} | ${r.aliexpressRule ? "כלל" : "—"} | ${r.kspRule ? "כלל" : "—"} | ${r.gap} | ${r.searchEn ?? ""} |`);
  console.log(l.join("\n"));
} else console.log(JSON.stringify(out, null, 1));
