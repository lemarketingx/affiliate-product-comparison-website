import test from "node:test";
import assert from "node:assert/strict";
import { explainRelevance, RELEVANCE_NOTE } from "../lib/tachles/relevance.ts";

test("word match is search relevance only and never says fits", () => {
  const r = explainRelevance("מסנן לשואב", { title: "מסנן HEPA לשואב אבק רובוטי", category: "בית" });
  assert.ok(r.reasons.some((x) => x.kind === "words"));
  assert.equal(r.compatibility, "not-verified");
  assert.equal(r.note, RELEVANCE_NOTE);
  for (const x of r.reasons) assert.ok(!/מתאים|תואם לדגם/.test(x.text.replace("תאימות לא נבדקה", "")), x.text);
});
test("part number and budget reasons come only from data present", () => {
  const r = explainRelevance("מסנן ST-1234 עד 100 ש״ח", { title: "Filter ST-1234 pack", price: 60, currency: "ILS" });
  assert.ok(r.reasons.some((x) => x.kind === "part" && x.text.includes("st-1234")));
  assert.ok(r.reasons.some((x) => x.kind === "budget"));
  const usd = explainRelevance("מסנן עד 100 ש״ח", { title: "מסנן", price: 5, currency: "USD" });
  assert.ok(!usd.reasons.some((x) => x.kind === "budget"), "USD price is never compared to a shekel budget");
  const none = explainRelevance("מסנן עד 100 ש״ח", { title: "מסנן", price: null, currency: "ILS" });
  assert.ok(!none.reasons.some((x) => x.kind === "budget"), "no price, no budget claim");
});
test("no query or no overlap yields no reasons", () => {
  assert.equal(explainRelevance("", { title: "x y z" }).reasons.length, 0);
  assert.equal(explainRelevance("תנור", { title: "כבל USB" }).reasons.length, 0);
});
