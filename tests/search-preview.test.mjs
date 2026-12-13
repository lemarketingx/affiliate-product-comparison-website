import test from "node:test";
import assert from "node:assert/strict";
import { previewProductHref, previewQuery } from "../lib/dealpilot/search-preview.ts";

test("search previews require a meaningful prefix and bound the query", () => {
  assert.equal(previewQuery("  מטען   Baseus  "), "מטען Baseus");
  assert.equal(previewQuery("!(): *"), "");
  assert.equal(previewQuery("x 2 +"), "");
  assert.equal(previewQuery("X20+"), "X20+");
  assert.equal(previewQuery("a".repeat(150)).length, 80);
});
test("search preview links start at the site's established product routes", () => {
  assert.equal(previewProductHref({ id: "79221", provider: "ksp" }), "/products/ksp/79221?via=search");
  assert.equal(previewProductHref({ id: "1005000000888", provider: "aliexpress" }), "/products/1005000000888");
});
