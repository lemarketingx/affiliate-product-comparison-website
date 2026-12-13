import test from "node:test";
import assert from "node:assert/strict";
import { purchaseChecks, shoppingAmount, shoppingDifference } from "../lib/dealpilot/purchase-check.ts";

test("pre-purchase calculator distinguishes unknown shipping from free delivery and compares to the agorot", () => {
  assert.equal(shoppingAmount("", true), null);
  assert.equal(shoppingAmount("0", true), 0);
  assert.equal(shoppingAmount("0"), null);
  assert.equal(shoppingAmount("19,90", true), 19.9);
  assert.equal(shoppingAmount("1e5"), null);
  assert.equal(shoppingAmount("-15", true), null);
  assert.equal(shoppingDifference(100.1 + 19.9, 120), 0);
  assert.equal(shoppingDifference(149.9, 149.91), -0.01);
});
test("headphones get specific questions without promising specs or compatibility", () => {
  assert.equal(purchaseChecks("אוזניות Sony USB-C עם כבל", "כבל", "local")[0][0], "חיבור ונוחות");
  assert.equal(purchaseChecks("מנהל כבלים מתאים לאוזניות", "מארגן כבלים", "import")[0][0], "מידות");
  assert.equal(purchaseChecks("מוצר לא ידוע", null, "import")[1][0], "הסכום בקופה");
});
