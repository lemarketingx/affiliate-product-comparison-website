// TACHLES FIT matcher. Titles below are real AliExpress listing titles (shortened) from the catalog.
import test from "node:test";
import assert from "node:assert/strict";
import { classify, detectKinds, extractModels, normalizeModelText } from "../lib/fit/match.ts";
import { FIT_MODELS, MANUFACTURER_RELATIONS, fitClickPage, modelKey, modelSlug } from "../lib/fit/reference.ts";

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

test("similar model names: each exact device, and unlisted variants never fall back to a listed model", () => {
  const cases = [
   ["Roborock S8 MaxV Ultra dust bag", ["roborock/s8-maxv-ultra"]],
   ["Roborock S8 filter", ["roborock/s8"]],
   ["Roborock S8 Pro Ultra filter", ["roborock/s8-pro-ultra"]],
   ["Roborock S8+ filter", ["roborock/s8-plus"]],
   ["Roborock S8 MaxV filter", []],
   ["Roborock Q Revo filter", ["roborock/q-revo"]],
   ["Roborock Qrevo S filter", ["roborock/q-revo-s"]],
   ["Roborock Qrevo Curv filter", []],
   ["Roborock Qrevo Edge filter", []],
   ["Roborock Qrevo MaxV filter", ["roborock/q-revo-maxv"]],
   ["Roborock Qrevo Master filter", []],
   ["Roborock Q7 Max filter", ["roborock/q7-max"]],
   ["Roborock Q7 Max+ filter", []],
   ["Roborock Q7+ filter", ["roborock/q7-plus"]],
   ["Roborock Q7 M5 filter", []],
   ["Roborock Q5 Pro+ filter", []],
   ["Roborock Q5 Max filter", []],
   ["Roborock Saros 10R mop", ["roborock/saros-10r"]],
   ["Roborock Saros 10 mop", ["roborock/saros-10"]],
   ["Roborock Saros 20 mop", []],
   ["Roborock S7 MaxV+ mop", ["roborock/s7-maxv-plus"]],
   ["Roborock S7 Max Ultra mop", ["roborock/s7-max-ultra"]],
   ["Roborock S7 Pro Ultra mop", ["roborock/s7-pro-ultra"]],
   ["Roborock T7S Plus mop", ["roborock/t7s-plus"]],
   ["Roborock T7 mop", []],
   ["Dreame L10s Ultra filter", ["dreame/l10s-ultra"]],
   ["Dreame L10s Ultra Gen 2 filter", ["dreame/l10s-ultra-gen-2"]],
   ["Dreame L10s Ultra Gen2 filter", ["dreame/l10s-ultra-gen-2"]],
   ["Dreame L10s Pro Ultra Heat filter", ["dreame/l10s-pro-ultra-heat"]],
   ["Dreame L10s Pro Ultra filter", []],
   ["Dreame L10s Pro filter", ["dreame/l10s-pro"]],
   ["Dreame L10 Ultra filter", ["dreame/l10-ultra"]],
   ["Dreame L10 Prime filter", []],
   ["Dreame L40s Ultra filter", ["dreame/l40s-ultra"]],
   ["Dreame L40s Pro Ultra filter", ["dreame/l40s-pro-ultra"]],
   ["Dreame L40 Ultra filter", ["dreame/l40-ultra"]],
   ["Dreame L40 Ultra Gen 2 filter", []],
   ["Dreame L40s Ultra AE filter", ["dreame/l40s-ultra-ae"]],
   ["Dreame X40 Ultra filter", ["dreame/x40-ultra"]],
   ["Dreame X40 Pro filter", ["dreame/x40-pro"]],
   ["Dreame X40 Master filter", []],
   ["Dreame X50 Ultra filter", ["dreame/x50-ultra"]],
   ["Dreame X50 Ultra Complete filter", []],
   ["Dreame X50 Master filter", ["dreame/x50-master"]],
   ["Dreame L50 Ultra filter", ["dreame/l50-ultra"]],
   ["Dreame L50 Pro Ultra filter", ["dreame/l50-pro-ultra"]],
   ["Dreame D10 Plus filter", ["dreame/d10-plus"]],
   ["Dreame D10s Plus filter", []],
   ["Dreame D9 Max filter", ["dreame/d9-max"]],
   ["Dreame D9 Pro filter", []],
   ["Xiaomi X20 filter", ["xiaomi/x20"]],
   ["Xiaomi X20+ filter", ["xiaomi/x20-plus"]],
   ["Xiaomi X20 Max filter", ["xiaomi/x20-max"]],
   ["Xiaomi X20 Pro filter", ["xiaomi/x20-pro"]],
   ["Xiaomi S10 filter", ["xiaomi/s10"]],
   ["Xiaomi S10+ filter", ["xiaomi/s10-plus"]],
   ["Xiaomi S10 Pro filter", []],
   ["Xiaomi S20+ filter", ["xiaomi/s20-plus"]],
   ["Xiaomi S40C filter", ["xiaomi/s40c"]],
   ["Xiaomi S40 filter", []],
   ["Xiaomi E10 filter", ["xiaomi/e10"]],
   ["Xiaomi E10C filter", []],
   ["Xiaomi M30S filter", ["xiaomi/m30s"]],
   ["Xiaomi M30 Pro filter", ["xiaomi/m30-pro"]],
   ["Xiaomi M30 filter", []],
   ["Dreame S10 filter", []],
   ["Xiaomi X10 Plus filter", ["xiaomi/x10-plus"]],
  ];
  for (const [t, exp] of cases) assert.deepEqual(models(t), [...exp].sort(), t);
  assert.deepEqual(models("חלקי חילוף עבור (Roborock Q7 M5 / Q7 M5+ / Q7 L5 / Q7 TF / Q7B / Q7T+) מברשת צד"), [], "Q7 M5, L5, TF and Q7B are not the Q7");
});

test("a dust box is a spare part, not a maintenance kit", () => {
  assert.deepEqual(detectKinds("קופסת איסוף אבק עבור שואב אבק רובוטי Mi, מתאים לדגמים Roborock S5, S6. אביזרים וחלקים, כולל ערכת ניקוי"), ["spare_part"]);
  assert.deepEqual(detectKinds("קופסת אבק עבור Roborock S7 T7S מיכל חלק חילוף"), ["spare_part"]);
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

test("Q10 variants do not match S5 and unlisted Qrevo variants do not fall back", () => {
  assert.deepEqual(models("Roborock Q10 S5 / Q10 S5+ main brush"), ["roborock/q10-s5", "roborock/q10-s5-plus"]);
  assert.deepEqual(models("Roborock Q10-S5V main brush"), []);
  assert.deepEqual(models("Roborock Q10 X5+ filter"), ["roborock/q10-x5-plus"]);
  assert.deepEqual(c("Replacement filter for Roborock Q10-S5 Plus").matches.map(m => [m.model, m.level, m.method]),
    [["roborock/q10-s5-plus", "possible", "seller_title"]]);
  assert.deepEqual(models("Roborock Qrevo S5V filter"), []);
  assert.deepEqual(models("Roborock S7 S70 S75 T7S מיכל אבק"), ["roborock/s7", "roborock/t7s"]);
  assert.deepEqual(models("עבור רובורוק E3 E4 S4 S4 מקס S5 S6 מסנן"), ["roborock/s5", "roborock/s6"]);
});

test("official evidence: built only from the manufacturer's own catalog, exact models, no series", async () => {
  const { buildEvidence } = await import("../lib/fit/evidence-build.ts");
  const src = { host: "us.roborock.com", brand: "roborock", name: "Roborock US official store", checkedAt: "2026-12-06" };
  const p = (title, sku, extra = {}) => ({ title, handle: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"), product_type: "Accessories", body_html: "", variants: [{ sku }], ...extra });
  const ev = buildEvidence([
    p("Roborock Dust Bag*6 pcs for S8 Pro Ultra, S8+, Q7 Series, Q10 S5+", "RR-CDYCX0-Q5-06"),
    p("Roborock Accessories Pack for Saros 10 (Not compatible with Saros 10R )", "RR-PJLB12-SAROS10-M12"),
    p("Roborock Main Brush Cover for Qrevo, Qrevo S", "RR-ZSZ0-QREVO-01"),
    p("Roborock Side Brush for Qrevo Curv Series, Qrevo S5V, Q10 S5V", "RR-BS2-QREVOCURV-02"),
    p("Roborock Official 200ml Floor Cleaning Solution for S8", "RR-QJY200ML-ALL-M01"),
    p("Roborock S8 Robot Vacuum with Sonic Mop", "RR-S80-M1", { product_type: "Robot Vacuums" }),
    p("Roborock Washable Filter (x2) for S8 Pro Ultra", "RR-S7LW-01", { body_html: "<p>Compatible models:</p><p>S7, S8 Pro Ultra</p>" }),
  ], src);
  const by = Object.fromEntries(ev.map((e) => [e.partNumbers[0], e]));
  assert.deepEqual(Object.keys(by).sort(), ["RR-CDYCX0-Q5-06", "RR-PJLB12-SAROS10-M12", "RR-S7LW-01", "RR-ZSZ0-QREVO-01"], "robots, liquids and series-only lists give no evidence");
  assert.deepEqual(by["RR-CDYCX0-Q5-06"].models, ["roborock/q10-s5-plus", "roborock/s8-plus", "roborock/s8-pro-ultra"], "the plus variant is exact; a generic series is not");
  assert.deepEqual(by["RR-PJLB12-SAROS10-M12"].excluded, ["roborock/saros-10r"]);
  assert.deepEqual(by["RR-PJLB12-SAROS10-M12"].kinds, ["maintenance_kit"]);
  assert.deepEqual(by["RR-ZSZ0-QREVO-01"].kinds, ["spare_part"], "a brush cover is not a brush");
  assert.deepEqual(by["RR-S7LW-01"].models, ["roborock/s8-pro-ultra"], "title and compatibility line must agree");
  assert.equal(by["RR-S7LW-01"].url, "https://us.roborock.com/products/" + "roborock-washable-filter-x2-for-s8-pro-ultra");
});

test("verification: the manufacturer's SKU in the listing verifies exactly its models; nothing else verifies", async () => {
  const { MANUFACTURER_RELATIONS } = await import("../lib/fit/reference.ts");
  const rel = MANUFACTURER_RELATIONS.find((r) => r.partNumbers.includes("RR-S7LW-01"));
  assert.ok(rel && rel.source.startsWith("https://us.roborock.com/products/") && /^\d{4}-\d{2}-\d{2}$/.test(rel.checkedAt));
  const r = c("פילטר רחיץ RR-S7LW-01 עבור Roborock S8 Pro Ultra / Q7 Max");
  const verified = r.matches.filter((m) => m.level === "verified").map((m) => m.model).sort();
  assert.deepEqual(verified, rel.models.map((s) => "roborock/" + s).sort());
  assert.ok(r.matches.every((m) => m.level !== "verified" || (m.source === rel.source && m.checkedAt === rel.checkedAt && m.method === "part_number")));
  assert.equal(r.matches.find((m) => m.model === "roborock/q7-max")?.level, "possible", "a seller-added model stays possible");
  assert.ok(c("מטלית RR-S7LW-01 עבור Roborock S8 Pro Ultra").matches.every((m) => m.level !== "verified"), "the SKU of a filter does not verify a mop");
  assert.ok(c("פילטר HEPA עבור Roborock S8 Pro Ultra, 5000 הזמנות, דירוג 4.9, מקורי").matches.every((m) => m.level !== "verified"), "seller words, orders and ratings never verify");
  const kit = c("ערכת אביזרים RR-PJLB12-Saros10-M12 עבור Roborock Saros 10 / Saros 10R: מברשת צד, פילטר, מטלית");
  assert.deepEqual(kit.matches.map((m) => [m.model, m.level]), [["roborock/saros-10", "verified"]]);
  assert.deepEqual(kit.refuted.map((x) => x.model), ["roborock/saros-10r"], "a model the manufacturer excludes is removed");
});

test("evidence registry integrity: exact listed models, official https pages, dated, real SKUs", async () => {
  const { MANUFACTURER_RELATIONS } = await import("../lib/fit/reference.ts");
  const keys = new Set(FIT_MODELS.map(modelKey));
  for (const r of MANUFACTURER_RELATIONS) {
    for (const m of [...r.models, ...r.excluded]) assert.ok(keys.has(r.brand + "/" + m), r.id + " " + m);
    assert.match(r.source, /^https:\/\/(us\.roborock\.com|www\.dreametech\.com|www\.mi\.com)\//, r.id);
    assert.match(r.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    for (const pn of r.partNumbers) assert.match(pn, /^[A-Z0-9][A-Z0-9-]{5,40}$/, r.id);
    assert.ok(!r.models.some((m) => r.excluded.includes(m)), r.id);
  }
});

test("SEO: no thin or duplicate pages; a kit does not make every part page indexable", async () => {
  const { seoIndex } = await import("../lib/fit/listing.ts");
  const L = (id, kinds, models) => ({ id, kinds, matches: models.map((model) => ({ model, level: "possible" })) });
  const s8 = "roborock/s8", s8p = "roborock/s8-plus";
  const kits = [1, 2, 3].map((i) => L("k" + i, ["maintenance_kit", "filter", "side_brush"], [s8, s8p]));
  const idx = seoIndex([...kits, L("f1", ["filter"], [s8]), L("m1", ["mop"], [s8])]);
  assert.ok(idx.has(s8) && idx.has(s8 + "|maintenance_kit"));
  assert.ok(!idx.has(s8 + "|filter"), "3 kits + 1 filter: only one listing is a filter on its own");
  assert.ok(!idx.has(s8 + "|side_brush") && !idx.has(s8 + "|mop"));
  assert.ok(idx.has(s8p), "a model page with enough products is indexed");
  assert.ok(!idx.has(s8p + "|maintenance_kit"), "kit page identical to the model page is not indexed again");
  const two = seoIndex([1, 2, 3].map((i) => L("b" + i, ["dust_bag"], [s8, s8p])).concat(L("x", ["mop"], [s8, s8p])));
  assert.ok(two.has(s8 + "|dust_bag") && !two.has(s8p + "|dust_bag"), "the same kind page under a second model is indexed once");
  assert.equal(seoIndex([L("a", ["filter"], [s8]), L("b", ["filter"], [s8])]).size, 0, "fewer than 3 products: nothing indexed");
  // Two distinct models whose pages show the same products and the same official parts: indexed once.
  const { relationsFor, FIT_MODELS: M } = await import("../lib/fit/reference.ts");
  const bare = M.filter((m) => relationsFor(m.brand, m.slug).length === 0).slice(0, 2).map((m) => m.brand + "/" + m.slug);
  const same = seoIndex([1, 2, 3].map((i) => L("d" + i, ["filter"], bare)));
  assert.equal([...same].filter((k) => !k.includes("|")).length, 1, "identical model pages: only the first is indexed");
  // A model with its own manufacturer parts list has its own content, so it keeps its page.
  const withRefs = M.filter((m) => relationsFor(m.brand, m.slug).length > 0).slice(0, 1).map((m) => m.brand + "/" + m.slug);
  const mixed = seoIndex([1, 2, 3].map((i) => L("e" + i, ["filter"], [bare[0], withRefs[0]])));
  assert.ok(mixed.has(bare[0]) && mixed.has(withRefs[0]), "same products but a distinct official parts list: both indexed");
});

test("FIT click page: same path for AliExpress and KSP, only known model and kind values", () => {
  assert.equal(fitClickPage("dreame/l10s-ultra", "filter"), "/go/fit/dreame/l10s-ultra/filter");
  assert.equal(fitClickPage("dreame/l10s-ultra", null), "/go/fit/dreame/l10s-ultra");
  assert.equal(fitClickPage("dreame/l10s-ultra", "<b>"), "/go/fit/dreame/l10s-ultra");
  assert.equal(fitClickPage("evil/x", "filter"), "/go/fit");
  assert.equal(fitClickPage(null, null), "/go/fit");
});
