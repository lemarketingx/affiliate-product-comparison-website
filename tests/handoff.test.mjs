import test from "node:test";
import assert from "node:assert/strict";
import { parseHandoff, withHandoff, safeReturn, backLabel, forward, EMPTY_HANDOFF } from "../lib/tachles/handoff.ts";

test("safeReturn accepts only same-site relative paths", () => {
  assert.equal(safeReturn("/project/garden-irrigation?a=1&s=2"), "/project/garden-irrigation?a=1&s=2");
  for (const bad of ["https://evil.example/x", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/a\nb", "", null, undefined, "/admin/catalog", "/api/admin/x", "/go/123", "/" + "a".repeat(700)])
    assert.equal(safeReturn(bad), null, String(bad));
});
test("parseHandoff validates every field", () => {
  const h = parseHandoff(new URLSearchParams("from=project&ret=/project/x%3Fa%3D1&budget=1500&model=roborock/s8-pro-ultra&part=SCRB01&pid=1005000000888&project=garden-irrigation&req=<b>x</b> שקט"));
  assert.deepEqual(h, { from: "project", ret: "/project/x?a=1", budget: 1500, model: "roborock/s8-pro-ultra", part: "SCRB01", pid: "1005000000888", project: "garden-irrigation", req: "b x /b שקט" });
  assert.doesNotMatch(h.req, /[<>]/);
});
test("garbage is dropped, not trusted", () => {
  const h = parseHandoff(new URLSearchParams("from=admin&ret=https://evil.example&budget=-5&model=../../etc&part=a&pid=abc&project=Bad%20Id"));
  assert.deepEqual(h, EMPTY_HANDOFF);
  assert.equal(parseHandoff({ budget: ["900", "1"] }).budget, 900);
  assert.equal(parseHandoff(new URLSearchParams("budget=10")).budget, null);
  assert.equal(parseHandoff(new URLSearchParams("budget=999999")).budget, null);
});
test("withHandoff round-trips and keeps existing params", () => {
  const url = withHandoff("/check?id=1005000000888", { from: "project", ret: "/project/p?a=1", budget: 800, model: "dreame/l10s-ultra" });
  const h = parseHandoff(new URL(url, "https://x.example").searchParams);
  assert.equal(new URL(url, "https://x.example").searchParams.get("id"), "1005000000888");
  assert.equal(h.from, "project"); assert.equal(h.ret, "/project/p?a=1"); assert.equal(h.budget, 800); assert.equal(h.model, "dreame/l10s-ultra");
});
test("withHandoff never writes an unsafe return", () => {
  assert.doesNotMatch(withHandoff("/check", { ret: "https://evil.example" }), /ret=/);
});
test("forward replaces origin and back target but keeps the user's data", () => {
  const h = parseHandoff(new URLSearchParams("from=fit&ret=/fit/roborock&budget=500&model=roborock/s8"));
  const next = forward(h, "check", "/check?id=1005000000888");
  assert.equal(next.budget, 500); assert.equal(next.model, "roborock/s8"); assert.equal(next.from, "check"); assert.equal(next.ret, "/check?id=1005000000888");
});
test("back label names the page the user came from", () => {
  assert.equal(backLabel(parseHandoff(new URLSearchParams("from=project&ret=/project/p"))), "חזרה לפרויקט");
  assert.equal(backLabel(parseHandoff(new URLSearchParams("from=home&ret=/home"))), "חזרה אל הבית שלי");
  assert.equal(backLabel(EMPTY_HANDOFF), null);
});
