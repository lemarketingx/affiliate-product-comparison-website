import test from "node:test";
import assert from "node:assert/strict";
import { planKspImport, parseKspImport, KSP_MAX_ROWS, KSP_MAX_FILE_ROWS } from "../lib/providers/ksp/import.ts";

const link = (n) => `https://ksp.co.il/appkey/22461/item/${n}`;
const csv = (n, start = 1000, mut = (i, line) => line) => "uin,name,price,url\n" + Array.from({ length: n }, (_, i) => mut(i, `${start + i},Item ${i} דגם,${10 + (i % 90)},${link(start + i)}`)).join("\n");

test("5,000 rows split into 500-row chunks, every chunk imports within the per-request limits", () => {
  const t0 = Date.now();
  const plan = planKspImport(csv(5000));
  assert.equal(plan.error, undefined);
  assert.equal(plan.chunks.length, 10);
  let items = 0;
  for (const c of plan.chunks) { const r = parseKspImport(c); assert.deepEqual(r.errors, []); assert.ok(r.rowsRead <= KSP_MAX_ROWS); items += r.items.length; }
  assert.equal(items, 5000);
  assert.ok(Date.now() - t0 < 5000, "load: 5,000 rows plan+parse under 5 s");
});
test("file over 5,000 rows is refused; the 50,000 background path can raise maxRows without changing the chunking", () => {
  assert.ok(planKspImport(csv(KSP_MAX_FILE_ROWS + 1)).error);
  const big = planKspImport(csv(50000), { maxRows: 50000 });
  assert.equal(big.chunks.length, 100);
});
test("duplicates across chunks are detected once, first row wins", () => {
  const plan = planKspImport(csv(700, 1000, (i, l) => (i === 650 ? `1000,Dup,5,${link(1000)}` : l)));
  assert.deepEqual(plan.duplicates, ["1000"]);
  assert.equal(plan.rowsPlanned, 699);
});
test("partial errors keep file row numbers and do not stop other rows", () => {
  const plan = planKspImport(csv(600, 2000, (i, l) => (i === 520 ? "2520,,5,https://evil.example/x" : l)));
  const results = plan.chunks.map((c) => parseKspImport(c));
  const errs = results.flatMap((r) => r.errors);
  assert.equal(errs.length, 1);
  assert.equal(errs[0].row, 522); // header is row 1, first item row 2
  assert.equal(results.reduce((n, r) => n + r.items.length, 0), 599);
});
test("catalog quality rules are not relaxed: invalid link and missing name still rejected per chunk", () => {
  const plan = planKspImport("uin,name,price,url\n1111,,5,https://ksp.co.il/appkey/22461/item/1111\n2222,Ok,5,https://ksp.co.il/appkey/99999/item/2222");
  const r = parseKspImport(plan.chunks[0]);
  assert.equal(r.items.length, 0);
  assert.equal(r.errors.length, 2);
});
test("chunks respect the byte limit with long descriptions", () => {
  const long = "x".repeat(1900);
  const plan = planKspImport("uin,name,price,url,description\n" + Array.from({ length: 1000 }, (_, i) => `${3000 + i},N${i}x,5,${link(3000 + i)},${long}`).join("\n"));
  for (const c of plan.chunks) assert.ok(new TextEncoder().encode(c).length <= 950_000);
  assert.ok(plan.chunks.length >= 2 && plan.chunks.every((c) => !parseKspImport(c).errors.some((e) => e.field === "file")));
});
