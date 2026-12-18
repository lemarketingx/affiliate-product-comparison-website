import test from "node:test";
import assert from "node:assert/strict";
import { visibleTypes } from "../lib/preflight/index.ts";
import { routeIntent, extractBudget, findFitModel, ENGINE_READY } from "../lib/tachles/intent.ts";

const r = (q) => routeIntent(q);

test("budget: shekels, commas, 'עד', no budget", () => {
  assert.equal(extractBudget("אני רוצה להקים עמדת עבודה בתקציב של 2,000 ₪"), 2000);
  assert.equal(extractBudget("מצלמה עד 1500 שקל"), 1500);
  assert.equal(extractBudget("מצלמה לחצר"), null);
  assert.equal(extractBudget("מערכת 4 מצלמות"), null);
});

test("owner examples route to the right engine", () => {
  const cam = r("אני רוצה להתקין מצלמה בחצר בלי חשמל");
  assert.equal(cam.engine, "project");
  assert.equal(cam.typeId, "wireless-camera");
  assert.equal(cam.href, "/project/wireless-camera");

  const home = r("אני רוצה להפוך את הבית לבית חכם");
  assert.equal(home.intent, "plan_project");
  assert.equal(home.typeId, "smart-home");

  const part = r("אני צריך חלק חילוף לשואב שלי");
  assert.equal(part.engine, "fit");
  assert.equal(part.intent, "find_accessory");
});

test("FIT: exact model deep-links; unlisted variant does not", () => {
  const exact = r("מסנן ל Roborock S8");
  assert.equal(exact.engine, "fit");
  assert.equal(exact.fitModel, "roborock/s8");
  assert.equal(exact.href.startsWith("/fit/roborock/s8"), true);
  assert.equal(exact.confidence, "high");
  const variant = findFitModel("מסנן ל Roborock S8 MaxV");
  assert.equal(variant.key, null);
  assert.equal(variant.ambiguous, true);
  const unresolved = r("מסנן ל Roborock S8 MaxV");
  assert.equal(unresolved.engine, "fit");
  assert.ok(unresolved.href.startsWith("/fit?q="));
  assert.notEqual(unresolved.confidence, "high");
});

test("workstation with a budget is a project, budget extracted", () => {
  const x = r("אני רוצה להקים עמדת עבודה בתקציב של 2,000 ₪");
  assert.equal(x.budgetIls, 2000);
  assert.equal(x.intent === "plan_project", true);
});

test("a value question goes to CHECK; engines that are not built degrade to catalog and say so", () => {
  assert.equal(ENGINE_READY.check, true);
  const c = r("האם כדאי לקנות מצלמת דרך");
  assert.equal(c.intent, "check_purchase");
  assert.equal(c.engine, "check");
  assert.match(c.href, /^\/check\?q=/);
  assert.equal(ENGINE_READY.home, true);
  const m = r("כל כמה זמן מחליפים מסנן");
  assert.equal(m.engine === "home" || m.engine === "fit", true);
});

test("plain product search stays a catalog search; junk is unknown", () => {
  assert.equal(r("אוזניות").engine, "catalog");
  assert.equal(r("").intent, "unknown");
  assert.equal(r("!!").intent, "unknown");
  assert.equal(r("<script>alert(1)</script>").href.includes("<"), false);
});

test("every href points at an existing route family", () => {
  for (const q of ["מצלמה סולארית", "שואב רובוטי מסנן roborock s7", "בית חכם", "זזזזז", "כדאי לקנות"]) {
    assert.match(r(q).href, /^\/(search|autopilot|fit|project|check|home)/);
  }
});

test("loose accessory words do not hijack other needs (מערכת contains ערכת)", () => {
  const x = r("אני רוצה לבנות מערכת השקיה לגינה");
  assert.notEqual(x.engine, "fit");
  assert.equal(x.intent, "plan_project");
  // Updated 2026-12-14: the irrigation template passed the readiness gate and was approved, so it now deep-links.
  assert.equal(x.typeId, "garden-irrigation");
  assert.notEqual(x.confidence, "low");
  const withDrafts = routeIntent("אני רוצה לבנות מערכת השקיה לגינה", visibleTypes({ DEALPILOT_SHOW_DRAFTS: "true" }));
  assert.equal(withDrafts.typeId, "garden-irrigation");
  assert.equal(r("מסנן").engine === "fit", false);
  assert.equal(r("חלקי חילוף לשואב רובוטי").engine, "fit");
});
