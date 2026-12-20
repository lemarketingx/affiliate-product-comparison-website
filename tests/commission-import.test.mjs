import test from "node:test";
import assert from "node:assert/strict";
import { parseCsv, suggestMapping, buildPreview, parseAmount, parseStatus, parseDate, splitAgainstStored } from "../lib/reports/commission-import.ts";

const csv = `מספר הזמנה,תאריך,סטטוס,עמלה,סכום הזמנה,מטבע,מזהה מעקב,שם מוצר
A100,05/12/2026,שולם,"12,50",250.00,ILS,t-1,"מטען, 65W"
A101,2026-12-06,בוטל,0,99,ILS,t-2,כבל
A102,07.12.2026,ממתין,3.2,40,₪,,
A100,05/12/2026,שולם,13.00,250,ILS,t-1,מטען
B1,,סטטוס?,1,1,ILS,,
bad id!,01/01/2026,שולם,1,1,ILS,,
A103,31/02/2026,שולם,1,1,ILS,,
`;

test("csv parser handles quotes, commas inside fields, BOM and delimiters", () => {
  const t = parseCsv("﻿" + csv);
  assert.equal(t[1][7], "מטען, 65W");
  assert.equal(parseCsv("a;b\n1;2")[1][1], "2");
  assert.equal(parseCsv("a\tb\r\n1\t2\r\n")[1][0], "1");
});
test("hebrew headers map automatically", () => {
  const m = suggestMapping(parseCsv(csv)[0]);
  assert.deepEqual(m, { order_id: 0, ordered_at: 1, status: 2, commission: 3, order_amount: 4, currency: 5, tracking_param: 6, item_name: 7 });
});
test("amounts, statuses and dates", () => {
  assert.equal(parseAmount("1,234.50"), 1234.5); assert.equal(parseAmount("1.234,50"), 1234.5); assert.equal(parseAmount("12,5"), 12.5);
  assert.equal(parseAmount("₪ 99"), 99); assert.equal(parseAmount("abc"), null); assert.equal(parseAmount("(5.00)"), -5);
  assert.equal(parseStatus("Refunded"), "canceled"); assert.equal(parseStatus("שולם"), "paid"); assert.equal(parseStatus("???"), null);
  assert.equal(parseDate("31/02/2026"), null); assert.equal(parseDate("05/12/2026"), "2026-12-05T00:00:00.000Z");
});
test("preview validates rows, reports lines, keeps the last duplicate, never invents status", () => {
  const t = parseCsv(csv);
  const p = buildPreview(t, suggestMapping(t[0]), { provider: "ksp", now: new Date("2026-12-14") });
  assert.deepEqual(p.rows.map((r) => r.order_id), ["A101", "A102", "A100"]);
  assert.equal(p.rows.find((r) => r.order_id === "A100").commission, 13);
  assert.equal(p.duplicatesInFile, 1);
  const codes = p.issues.map((i) => i.code).sort();
  assert.deepEqual(codes, ["bad_date", "bad_order_id", "bad_status", "duplicate"]);
  assert.equal(p.issues.find((i) => i.code === "bad_status").line, 6); // header=1, A100=2, A101=3, A102=4, duplicate A100=5, B1=6
  assert.deepEqual(p.totals.ILS, { pending: 3.2, paid: 13, canceled: 0 });
});
test("a missing status column blocks the import instead of assuming paid", () => {
  const p = buildPreview([["order", "commission"], ["X1", "5"]], { order_id: 0, commission: 1 }, { provider: "ksp" });
  assert.equal(p.rows.length, 0); assert.equal(p.issues[0].code, "no_status");
});
test("KSP reports must be in shekels; AliExpress defaults to USD and keeps the currency", () => {
  const t = [["id", "status", "commission", "currency"], ["Z1", "paid", "2", "USD"]];
  const m = { order_id: 0, status: 1, commission: 2, currency: 3 };
  assert.equal(buildPreview(t, m, { provider: "ksp" }).issues[0].code, "currency_mismatch");
  const a = buildPreview(t, m, { provider: "aliexpress" });
  assert.equal(a.rows[0].currency, "USD");
  assert.equal(buildPreview([["id", "status", "commission"], ["Z2", "paid", "2"]], { order_id: 0, status: 1, commission: 2 }, { provider: "aliexpress" }).rows[0].currency, "USD");
});
test("rows already stored are updates, not new revenue", () => {
  const t = parseCsv(csv); const p = buildPreview(t, suggestMapping(t[0]), { provider: "ksp", now: new Date("2026-12-14") });
  const s = splitAgainstStored(p.rows, new Set(["A100"]));
  assert.equal(s.updated.length, 1); assert.equal(s.created.length, 2);
});

import { readFileSync } from "node:fs";
import { readXlsx, XlsxError } from "../lib/reports/xlsx-read.ts";

test("xlsx: first sheet is read, shared strings, numbers and Excel serial dates become a preview", () => {
  const table = readXlsx(readFileSync(new URL("./fixtures/commissions.xlsx", import.meta.url)));
  assert.equal(table.length, 4);
  assert.deepEqual(table[0], ["Order ID", "Order Date", "Status", "Commission", "Currency", "Product ID", "Order Amount"]);
  const m = suggestMapping(table[0]);
  assert.equal(m.product_id, 5);
  const p = buildPreview(table, m, { provider: "aliexpress", now: new Date("2026-12-14T00:00:00Z") });
  assert.equal(p.rows.length, 3, JSON.stringify(p.issues));
  assert.equal(p.rows[0].ordered_at.slice(0, 10), "2025-12-09");
  assert.deepEqual(p.rows.map((r) => r.status), ["paid", "canceled", "pending"]);
  assert.deepEqual(p.rows.map((r) => r.product_id), ["1005000000001", "1005000000002", null]);
  assert.deepEqual(p.totals.USD, { pending: 3.1, paid: 2.5, canceled: 1.2 });
});
test("xlsx: garbage, truncated files and oversize files are refused with a code, never a crash", () => {
  for (const bad of [Buffer.from("not a zip"), Buffer.alloc(0), readFileSync(new URL("./fixtures/commissions.xlsx", import.meta.url)).subarray(0, 200)])
    assert.throws(() => readXlsx(bad), (e) => e instanceof XlsxError);
  assert.throws(() => readXlsx(Buffer.alloc(5_000_001)), (e) => e instanceof XlsxError && e.code === "TOO_LARGE");
});
