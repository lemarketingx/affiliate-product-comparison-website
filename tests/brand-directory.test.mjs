import test from "node:test";
import assert from "node:assert/strict";
import { brandSlug, buildBrandDirectory, kspBrandForSlug } from "../lib/dealpilot/brand-directory.ts";

test("brandSlug is stable and URL safe", () => {
  assert.equal(brandSlug("TP-Link"), "tp-link");
  assert.equal(brandSlug("Harman Kardon"), "harman-kardon");
  assert.equal(brandSlug("Head & Shoulders"), "head-shoulders");
  assert.equal(brandSlug("Dr. Fischer"), "dr-fischer");
});

test("directory merges a KSP brand into the curated brand with the same name", () => {
  const dir = buildBrandDirectory(new Map([["anker", 30], ["ugreen", 5]]), [["Anker", 12], ["Samsung", 40], ["", 3], ["Bad", 0]]);
  const anker = dir.find((b) => b.slug === "anker");
  assert.deepEqual([anker.aliCount, anker.kspCount, anker.total, anker.curated], [30, 12, 42, true]);
  const samsung = dir.find((b) => b.slug === "samsung");
  assert.deepEqual([samsung.aliCount, samsung.kspCount, samsung.curated], [0, 40, false]);
  assert.equal(dir.find((b) => b.slug === "bad"), undefined, "a brand with no products is not listed");
  assert.deepEqual(dir.map((b) => b.slug), ["anker", "samsung", "ugreen"], "most products first");
});

test("brands with no products are not listed", () => {
  assert.deepEqual(buildBrandDirectory(new Map(), []), []);
});

test("kspBrandForSlug resolves curated and KSP-only slugs", () => {
  const ksp = [["Anker", 1], ["Harman Kardon", 2]];
  assert.equal(kspBrandForSlug("anker", ksp), "Anker");
  assert.equal(kspBrandForSlug("harman-kardon", ksp), "Harman Kardon");
  assert.equal(kspBrandForSlug("nope", ksp), null);
});
