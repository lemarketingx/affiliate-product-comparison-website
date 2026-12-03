import test from "node:test";
import assert from "node:assert/strict";
import { balancedWordmarkHeight } from "../lib/brand-wordmark.ts";

test("balanced wordmarks: a 4.5:1 logo keeps the 24px base", () => {
  assert.equal(balancedWordmarkHeight(450, 100), 24);
});

test("balanced wordmarks: wide logos grow, compact ones shrink, within 16–30px", () => {
  const ugreen = balancedWordmarkHeight(300, 55);   // ~5.5:1
  const rockbros = balancedWordmarkHeight(584, 53); // ~11:1
  assert.ok(rockbros < ugreen, "wider logo is shorter, but its area stays close");
  assert.ok(rockbros * (584 / 53) > ugreen * (300 / 55), "wider logo is not drawn smaller overall");
  assert.equal(balancedWordmarkHeight(100, 100), 30);
  assert.equal(balancedWordmarkHeight(5000, 10), 16);
});

test("balanced wordmarks: missing dimensions fall back to 24px", () => {
  assert.equal(balancedWordmarkHeight(0, 0), 24);
  assert.equal(balancedWordmarkHeight(Number.NaN, 20), 24);
});
