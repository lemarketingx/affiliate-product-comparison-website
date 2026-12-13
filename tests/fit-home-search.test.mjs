import test from "node:test";
import assert from "node:assert/strict";
import { fitSearchOptions } from "../lib/fit/model-search.ts";
import { resolveFitModel, searchFitModels } from "../lib/fit/model-query.ts";
import { fitRoute } from "../lib/fit/route.ts";

test("home search recognizes Hebrew brand aliases and exact model variants", () => {
  for (const [q, key] of [
    ["דרימי x40 ultra", "dreame/x40-ultra"],
    ["roborock q10-s5+", "roborock/q10-s5-plus"],
    ["S5", "roborock/s5"],
    ["שיאומי X20 פלוס", "xiaomi/x20-plus"],
  ]) assert.equal(resolveFitModel(fitSearchOptions, q)?.key, key, q);
});

test("ambiguous and unknown queries never auto-select a model", () => {
  assert.equal(resolveFitModel(fitSearchOptions, "X40"), null);
  assert.equal(resolveFitModel(fitSearchOptions, "S40XYZ"), null);
  assert.equal(resolveFitModel(fitSearchOptions, " "), null);
  assert.equal(searchFitModels(fitSearchOptions, "Dreame X40")[0]?.model.key, "dreame/x40-ultra");
});

test("home GET search returns a canonical redirect only when safe", () => {
  assert.deepEqual(fitRoute("/fit", new URLSearchParams("q=roborock+q10+s5%2B")), { redirect: "/fit/roborock/q10-s5-plus" });
  assert.deepEqual(fitRoute("/fit", new URLSearchParams("q=x40")), {});
  assert.deepEqual(fitRoute("/fit", new URLSearchParams("q=https%3A%2F%2Fexample.com")), {});
});
