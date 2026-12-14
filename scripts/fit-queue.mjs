// FIT verification queue: models ordered by purchase potential (possible-match count),
// with whether an official manufacturer source already exists (lib/fit/evidence.ts).
//   node --experimental-strip-types scripts/fit-queue.mjs demand.json   # demand: {"brand/model": matches}
// Offline; no provider call. Output feeds docs/tachles-2/36-fit-verification-process.md.
import fs from "node:fs";
import { OFFICIAL_EVIDENCE } from "../lib/fit/evidence.ts";
const demand = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const byModel = new Map();
for (const e of OFFICIAL_EVIDENCE) for (const m of e.models) (byModel.get(m) ?? byModel.set(m, []).get(m)).push(...e.partNumbers);
const rows = Object.entries(demand).sort((a, b) => b[1] - a[1]).map(([model, n]) => {
  const pns = [...new Set(byModel.get(model) ?? [])];
  return { model, matches: n, officialParts: pns.length,
    next: pns.length ? "search listings for the OEM part numbers; else admin approval" : "find the official manufacturer page, record part number + quote" };
});
console.log(JSON.stringify(rows, null, 1));
