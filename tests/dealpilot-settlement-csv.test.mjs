import test from "node:test";
import assert from "node:assert/strict";
import { readSettlementCsv, summarizeSettlements } from "../lib/aliexpress/settlement-csv.ts";

const columns = { reference: 0, status: 1, amount: 2, currency: 3 };

test("settlement report keeps currencies separate and excludes estimates and conflicting rows", () => {
  const { rows } = readSettlementCsv("\uFEFFId,Status,Amount,Currency\r\n1,Completed Settlement,12.30,USD\r\n1,Settled,12.3,USD\r\n2,Buyer Confirmed Receipt,110.80,USD\r\n3,Settled,3.15,EUR\r\n4,Settled,1.50,USD\r\n4,Invalid,1.5,USD\r\n5,Settled,-0.25,EUR");
  assert.deepEqual(summarizeSettlements(rows, columns), {
    included: 3, skipped: 1, conflicts: 1, duplicates: 1, malformedReferences: 0,
    totals: [{ currency: "EUR", amount: "2.9" }, { currency: "USD", amount: "12.3" }],
  });
});

test("settlement import supports quoted fields and rejects mismatched or duplicate columns", () => {
  const parsed = readSettlementCsv('Id;Status;Amount;Currency;"Title; notes"\nA;Settled;1.11;ILS;"A ""quoted"" value"');
  assert.equal(parsed.headers[4], "Title; notes");
  assert.equal(parsed.rows[0][4], 'A "quoted" value');
  assert.throws(() => summarizeSettlements(parsed.rows, { ...columns, currency: 2 }), /עמודות/);
  assert.throws(() => readSettlementCsv("Id,Status,Amount,Currency\nA,Settled,12"), /עמודות/);
});
