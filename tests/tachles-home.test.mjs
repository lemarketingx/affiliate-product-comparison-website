import test from "node:test";
import assert from "node:assert/strict";
import { fitLinkFor } from "../lib/tachles/home-links.ts";
import { parseHome, serializeHome, warranty, reminders, repurchaseList, checkLinkFor, ITEM_LIMIT } from "../lib/tachles/home.ts";

const item = (o = {}) => ({ id: "abc12345", name: "שואב", model: "", room: "סלון", purchasedAt: "2026-01-10", warrantyMonths: 12, note: "", upkeep: [], catalogId: null, projectId: null, watchTarget: null, ...o });
const NOW = Date.parse("2026-12-13T00:00:00Z");

test("round trip and hostile input", () => {
  const s = { v: 1, items: [item()] };
  assert.deepEqual(parseHome(serializeHome(s)).items[0].name, "שואב");
  for (const bad of [null, "", "{", "[]", '{"v":2,"items":[]}', '{"v":1,"items":"x"}']) assert.deepEqual(parseHome(bad).items, []);
  const p = parseHome(JSON.stringify({ v: 1, items: [item({ name: "<b>x</b>", room: "nope", purchasedAt: "yesterday", warrantyMonths: -3, catalogId: "../x" }), { id: "__proto__", name: "p" }] }));
  assert.equal(p.items.length, 1);
  assert.equal(p.items[0].room, "אחר"); assert.equal(p.items[0].purchasedAt, null);
  assert.equal(p.items[0].warrantyMonths, null); assert.equal(p.items[0].catalogId, null);
  assert.ok(!p.items[0].name.includes("<"));
});
test("limit and duplicate ids", () => {
  const many = Array.from({ length: ITEM_LIMIT + 20 }, (_, i) => item({ id: "id" + String(i).padStart(6, "0") }));
  assert.equal(parseHome(JSON.stringify({ v: 1, items: many })).items.length, ITEM_LIMIT);
  assert.equal(parseHome(JSON.stringify({ v: 1, items: [item(), item()] })).items.length, 1);
});
test("warranty: unknown without data, expired, ending soon, active", () => {
  assert.equal(warranty(item({ purchasedAt: null }), NOW).status, "unknown");
  assert.equal(warranty(item({ warrantyMonths: null }), NOW).status, "unknown");
  assert.equal(warranty(item({ purchasedAt: "2025-01-01", warrantyMonths: 12 }), NOW).status, "expired");
  assert.equal(warranty(item({ purchasedAt: "2025-12-31", warrantyMonths: 12 }), NOW).status, "ending_soon");
  assert.equal(warranty(item({ purchasedAt: "2026-11-01", warrantyMonths: 24 }), NOW).status, "active");
});
test("reminders: overdue/soon/ok, never_done when no base date, repurchase only consumables", () => {
  const up = (o) => ({ id: "u1234567", label: "החלפת פילטר", everyDays: 90, lastDoneAt: null, consumable: true, ...o });
  const it = item({ upkeep: [up({ lastDoneAt: "2026-08-01" }), up({ id: "u2234567", label: "ניקוי", consumable: false, lastDoneAt: "2026-12-01" })] });
  const rs = reminders([it], NOW);
  assert.equal(rs[0].state, "overdue");
  assert.equal(rs[1].state, "ok");
  assert.equal(repurchaseList(rs).length, 1);
  const nd = reminders([item({ purchasedAt: null, upkeep: [up()] })], NOW);
  assert.equal(nd[0].state, "never_done"); assert.equal(nd[0].dueInDays, null);
});
test("links: FIT only for a reference model; CHECK link is always safe", () => {
  assert.equal(fitLinkFor({ name: "מקרר", model: "" }), null);
  assert.equal(fitLinkFor({ name: "שואב Roborock S8", model: "" }), "/fit/roborock/s8");
  assert.match(checkLinkFor({ name: "x&y", model: "", catalogId: null }), /^\/check\?q=x%26y$/);
  assert.equal(checkLinkFor({ name: "x", model: "", catalogId: "100500" }), "/check?id=100500");
});
