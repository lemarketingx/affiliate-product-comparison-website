// TACHLES FIT matcher. Titles below are real AliExpress listing titles (shortened) from the catalog.
import test from "node:test";
import assert from "node:assert/strict";
import { classify, detectKinds, extractModels, normalizeModelText } from "../lib/fit/match.ts";
import { FIT_MODELS, MANUFACTURER_RELATIONS, modelKey, modelSlug } from "../lib/fit/reference.ts";

const models = (title) => extractModels(title).models.sort();
const c = (title, extra = {}) => classify({ id: "1005000000001", title, ...extra.input }, extra.decisions ?? []);

test("normalizer unifies glued variants, plus signs and list separators", () => {
  assert.equal(normalizeModelText("S7MaxV Ultra"), "s7 maxv ultra");
  assert.equal(normalizeModelText("X20+"), "x20 plus");
  assert.equal(normalizeModelText("Qrevo/Q Revo"), "q revo | q revo");
  assert.equal(normalizeModelText("L10s Ultra Gen2"), "l10 s ultra gen 2");
});

test("model keys are unique and slugs are URL safe", () => {
  const keys = FIT_MODELS.map(modelKey);
  assert.equal(new Set(keys).size, keys.length);
  for (const m of FIT_MODELS) assert.match(m.slug, /^[a-z0-9-]+$/);
  assert.equal(modelSlug("S8+"), "s8-plus");
});

test("similar model names never collapse into the shorter model", () => {
  assert.deepEqual(models("חלקי חילוף לשואב אבק רובוטי Roborock S8 Pro Ultra S8+: מברשות צד, מסנני HEPA"), ["roborock/s8-plus", "roborock/s8-pro-ultra"]);
  assert.deepEqual(models("מגבות למטלית Roborock S7 MaxV Ultra"), ["roborock/s7-maxv-ultra"]);
  assert.deepEqual(models("החלפת מברשת ראשית Roborock S7Max"), [], "S7 Max is not an S7");
  assert.deepEqual(models("חלקי חילוף ואביזרים ל-Dreame L10s Ultra Gen 3 Gen3 - מברשת צדית ראשית"), [], "Gen 3 is not listed");
  assert.deepEqual(models("חלקי חילוף תואמים ל-( Dreame L10s Ultra / L10 Ultra ) - מברשת צד"), ["dreame/l10-ultra", "dreame/l10s-ultra"]);
  assert.deepEqual(models("חלקי Roborock Qrevo 5AE / Curv / Edge מסננת מברשת"), [], "Qrevo 5AE is not a Q Revo");
  assert.deepEqual(models("אביזרים לרובורוק Qrevo Curv 2 Pro, Qrevo CurvX: מברשת ראשית"), []);
  assert.deepEqual(models("שקי אבק ל-Xiaomi X20 Pro/Max"), ["xiaomi/x20-pro"], "a slash ends the model name");
});

test("a model belongs to the brand named before it", () => {
  const t = "רפידות סמרטוט לשקית אבק עבור Xiaomi X20 Plus/X10 Plus/X20 Max/X10+, עבור Dreame L10 Ultra/S10/S10 Pro חלקי חילוף";
  const found = models(t);
  assert.ok(found.includes("xiaomi/x20-plus") && found.includes("dreame/l10-ultra"));
  assert.ok(!found.includes("xiaomi/s10"), "Dreame S10 is not the Xiaomi S10");
  assert.deepEqual(models("מטלית לשואב שיאומי X20+, חלקי חילוף לדרים L10s Ultra/S10"), ["dreame/l10s-ultra", "xiaomi/x20-plus"]);
  assert.deepEqual(models("filter S8 Pro Ultra"), [], "no brand, no model");
});

test("Hebrew spellings of suffixes are the same model", () => {
  assert.deepEqual(models("עבור xiaomi רובוט ואקום s10 פלוס מברשת מסנן"), ["xiaomi/s10-plus"]);
  assert.deepEqual(models("חלקים תואמים עבור רובורוק S7 פרו אולטרה"), ["roborock/s7-pro-ultra"]);
});

test("accessory kinds: side and main brushes, kits and mop sets", () => {
  assert.deepEqual(detectKinds("מברשת צדית ראשית Roborock S8"), ["main_brush", "side_brush"]);
  assert.deepEqual(detectKinds("ערכת מטליות ספוגיות להחלפה Xiaomi X20"), ["mop"], "a mop set is not a maintenance kit");
  assert.deepEqual(detectKinds("Dreame X40 Ultra מברשות צדיות, מטליות לניגוב, מסנני HEPA, שקי אבק").slice(0, 1), ["maintenance_kit"]);
  assert.deepEqual(detectKinds("מברשת Dreame TriCut עבור X40 Ultra"), ["main_brush"]);
});

test("devices, liquids, batteries and routers are not accessories", () => {
  assert.equal(c("שואב אבק רובוטי Xiaomi H50, כולל פונקציית שטיפה, עוצמת שאיבה של 10000Pa, ניווט בלייזר LDS").accessory, false);
  assert.equal(c("נוזל ניקוי בנפח 500 מיליליטר עבור Dreame X40 Ultra חלקי חילוף ואביזרים").accessory, false);
  assert.equal(c("סוללת החלפה עבור Xiaomi Roborock S55 S5 MAX 14.4V").accessory, false);
  assert.equal(c("תמיסת ניקוי רצפה בנפח 480 מיליליטר עבור Roborock S8 Pro Ultra/S7 MaxV Ultra").accessory, false);
  assert.equal(c("נתב שיאומי BE5000 Wi-Fi 7, מגבר אותות, Mi Home").accessory, false);
  assert.equal(c("אביזרים לשואב אבק רובוטי Dreame L40 Ultra / X40 Ultra, שקיות אבק, מסנני HEPA").accessory, true);
});

test("a seller naming the model is only a possible match", () => {
  const r = c("חלקי חילוף לשואב אבק רובוטי Dreame X40 Ultra / X40 Pro - מברשות צדיות, מסנני HEPA", { input: { rejectReasons: ["brand"] } });
  assert.equal(r.level, "possible");
  assert.ok(r.matches.every((m) => m.level === "possible" && m.method === "seller_title"));
  assert.equal(r.origin, "compatible", "a third-party listing is never called original");
});

test("a manufacturer part number verifies the manufacturer's models for that kind only", () => {
  const rel = MANUFACTURER_RELATIONS.find((r) => r.partNumber === "B106GL-ZX");
  const r = c("Xiaomi main brush B106GL-ZX מברשת ראשית להחלפה");
  for (const slug of rel.models) assert.ok(r.matches.some((m) => m.model === "xiaomi/" + slug && m.level === "verified" && m.method === "part_number" && m.source === rel.source));
  assert.equal(c("Xiaomi filter B106GL-ZX פילטר").level === "verified", false, "a filter title with a brush part number is not verified");
  assert.equal(c("Xiaomi S10 B106GL מברשת ראשית").matches.some((m) => m.level === "verified"), false, "a device code is not a part number");
});

test("admin decisions: approve verifies, reject removes, origin and kinds override", () => {
  const title = "חלקי חילוף לשואב אבק רובוטי Dreame X40 Ultra / X40 Pro - מברשות צדיות, מסנני HEPA";
  const decisions = [
    { product_id: "1005000000001", model: "dreame/x40-pro", decision: "reject" },
    { product_id: "1005000000001", model: "dreame/x40-ultra", decision: "approve", origin: "compatible", kinds: ["filter"] },
    { product_id: "1005000000002", model: "dreame/x40-pro", decision: "approve" },
  ];
  const r = c(title, { decisions });
  assert.deepEqual(r.matches.map((m) => [m.model, m.level, m.method]), [["dreame/x40-ultra", "verified", "manual"]]);
  assert.deepEqual(r.kinds, ["filter"]);
  assert.equal(r.origin, "compatible");
});

test("nothing becomes verified without evidence", () => {
  for (const t of ["Roborock S8 filter replacement", "שקית אבק תואמת ל-Roborock, S8+, S8 Pro Ultra", "Dreame L10s Ultra accessory kit side brush filter"])
    assert.ok(c(t).matches.every((m) => m.level !== "verified"), t);
});

test("FIT URLs: finder redirect and real 404 for unknown brands, models and kinds", async () => {
  const { fitRoute } = await import("../lib/fit/route.ts");
  const p = (q = "") => new URLSearchParams(q);
  assert.deepEqual(fitRoute("/fit", p("model=dreame/l10s-ultra&kind=filter")), { redirect: "/fit/dreame/l10s-ultra?kind=filter" });
  assert.deepEqual(fitRoute("/fit", p("model=dreame/l10s-ultra&kind=battery")), { redirect: "/fit/dreame/l10s-ultra" });
  assert.deepEqual(fitRoute("/fit", p("model=https://evil.example")), {});
  assert.deepEqual(fitRoute("/fit/dreame/l10s-ultra/main-brush", p()), {});
  assert.deepEqual(fitRoute("/fit/dreame/l10s-ultra/battery", p()), { notFound: true });
  assert.deepEqual(fitRoute("/fit/dreame/l99", p()), { notFound: true });
  assert.deepEqual(fitRoute("/fit/dyson", p()), { notFound: true });
  assert.deepEqual(fitRoute("/fit/accessories/dust-bag", p()), {});
  assert.deepEqual(fitRoute("/fit/accessories/x", p()), { notFound: true });
});

test("classification is cacheable; the price policy is applied at read time", async () => {
  const { classifyListings, priceListings } = await import("../lib/fit/listing.ts");
  const base = { image: null, affiliate_url: "https://s.click.aliexpress.com/e/_x", orders: 500, currency: "ILS", status: "rejected", reject_reasons: ["brand"] };
  const items = classifyListings([
    { ...base, product_id: "1005000000011", title: "מסנן HEPA להחלפה עבור Dreame L10s Ultra", price: "29.5", price_observed_at: "2026-12-06T10:00:00Z" },
    { ...base, product_id: "1005000000012", title: "נתב שיאומי BE5000 Wi-Fi 7, מגבר אותות", price: "199", price_observed_at: "2026-12-06T10:00:00Z" },
  ], [], []);
  assert.deepEqual(items.map((i) => i.id), ["1005000000011"], "non-accessories are not kept in the snapshot");
  assert.equal(priceListings(items, new Date("2026-12-06T20:00:00Z"), 30)[0].price, 29.5);
  assert.equal(priceListings(items, new Date("2026-12-07T17:00:00Z"), 30)[0].price, null, "31 hours later the same snapshot withholds the price");
});
