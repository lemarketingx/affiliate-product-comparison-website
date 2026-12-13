import test from "node:test";
import assert from "node:assert/strict";
import { purchaseChecks } from "../lib/dealpilot/purchase-check.ts";

test("headphones get specific questions without promising specs or compatibility", () => {
  assert.equal(purchaseChecks("אוזניות Sony USB-C עם כבל", "כבל", "local")[0][0], "חיבור ונוחות");
  assert.equal(purchaseChecks("מנהל כבלים מתאים לאוזניות", "מארגן כבלים", "import")[0][0], "מידות");
  assert.equal(purchaseChecks("מוצר לא ידוע", null, "import")[1][0], "הסכום בקופה");
});
