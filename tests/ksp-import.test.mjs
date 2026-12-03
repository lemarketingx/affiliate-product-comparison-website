import test from "node:test";
import assert from "node:assert/strict";
import { parseKspPriceUpdate, parseKspReport, parseKspImport, parsePrice, parseDelimited, validateAffiliateUrl, validateImageUrl, detectBrand, cleanText, csvCell, kspTemplateCsv, KSP_MAX_ROWS } from "../lib/providers/ksp/import.ts";
import { offerPriceView, safeOfferUrl } from "../lib/providers/offers.ts";

const NOW = new Date("2026-12-02T10:00:00Z");
const link = (uin, id = "22461") => `https://ksp.co.il/appkey/${id}/item/${uin}`;

test("a table pasted from the KSP panel (tabs, Hebrew headers) becomes drafts", () => {
  const paste = [
    ["שם מוצר", 'מק"ט', "UIN", "קטגוריה", "מחיר רגיל", "מחיר מבצע", "אחוז הנחה", "אחוז עמלה", "עמלה משוערת", "קישור שותפים", "תמונה"].join("\t"),
    ["Xiaomi Robot Vacuum 6 Max", "BHR9999EU", "511966", "שואבים רובוטיים", "₪4,999", "4,679", "6%", "3.72", "174.06", link(511966), "511966.jpg"].join("\t"),
    ["זוג מסננים Xiaomi E10", "", "403356", "אביזרים", "58", "", "", "2.07", "1.20", link(403356), ""].join("\t"),
  ].join("\n");
  const r = parseKspImport(paste, { now: NOW });
  assert.equal(r.errors.length, 0, JSON.stringify(r.errors));
  assert.equal(r.items.length, 2);
  const [a, b] = r.items;
  assert.deepEqual([a.external_id, a.sku, a.brand, a.price, a.list_price, a.commission_amount, a.commission_percent], ["511966", "BHR9999EU", "Xiaomi", 4679, 4999, 174.06, 3.72]);
  assert.equal(a.image_url, null, "a bare file name is never turned into an image URL");
  assert.ok(r.warnings.some((w) => w.field === "image_url"));
  assert.deepEqual([b.price, b.list_price], [58, null], "only a regular price: no previous price, no discount");
  assert.equal(a.verified_at, null, "not verified unless the admin says so");
  assert.equal(a.observed_at, NOW.toISOString());
});

test("verifiedNow marks rows with a price as verified, never rows without one", () => {
  const csv = `uin,name,price,url\n1001,Item one,10,${link(1001)}\n1002,Item two,,${link(1002)}\n`;
  const r = parseKspImport(csv, { now: NOW, verifiedNow: true });
  assert.equal(r.items[0].verified_at, NOW.toISOString());
  assert.equal(r.items[1].verified_at, null);
  assert.equal(r.items[1].observed_at, null);
  assert.equal(parseKspImport(`uin,name,url\n12,Short id,${link(12)}\n`).errors[0].field, "uin", "UINs are 4-12 digits");
});

test("affiliate links: only https KSP, this affiliate id, the same UIN", () => {
  assert.deepEqual(validateAffiliateUrl(link(511966)), { url: link(511966), uin: "511966" });
  assert.equal(validateAffiliateUrl("https://www.ksp.co.il/appkey/22461/item/5555/").uin, "5555");
  for (const bad of [link(1, "99999"), "http://ksp.co.il/appkey/22461/item/1", "https://ksp.co.il.evil.com/appkey/22461/item/1",
    "https://evil.com/?u=https://ksp.co.il/appkey/22461/item/1", "https://user:pw@ksp.co.il/appkey/22461/item/1",
    "https://ksp.co.il/web/item/1", "javascript:alert(1)", "https://ksp.co.il:8443/appkey/22461/item/1"]) assert.equal(validateAffiliateUrl(bad), null, bad);
  const r = parseKspImport(`uin,name,price,url\n7777,Thing,5,${link(8888)}\n`);
  assert.equal(r.items.length, 0);
  assert.match(r.errors[0].message, /8888/);
});

test("images: absolute https on a KSP host only", () => {
  assert.equal(validateImageUrl("https://img.ksp.co.il/item/1.jpg"), "https://img.ksp.co.il/item/1.jpg");
  for (const bad of ["1.jpg", "/img/1.jpg", "http://ksp.co.il/1.jpg", "https://cdn.evil.com/1.jpg", "https://ksp.co.il.evil.com/1.jpg"]) assert.equal(validateImageUrl(bad), null, bad);
});

test("prices are normalised and anything ambiguous is rejected", () => {
  assert.equal(parsePrice("₪1,299.90"), 1299.9);
  assert.equal(parsePrice("1 299"), 1299);
  assert.equal(parsePrice("4679"), 4679);
  for (const bad of ["", "0", "-5", "abc", "12,34", "1.234"]) assert.equal(parsePrice(bad), null, bad);
  const r = parseKspImport(`uin,name,price,sale_price,url\n1001,Odd,100,150,${link(1001)}\n`);
  assert.deepEqual([r.items[0].price, r.items[0].list_price], [150, null], "sale above regular: no discount shown");
});

test("CSV formula injection and HTML are neutralised", () => {
  assert.deepEqual(cleanText("=HYPERLINK(\"http://x\")", 100), { value: 'HYPERLINK("http://x")', neutralized: true });
  assert.equal(cleanText("+cmd", 100).value, "cmd");
  assert.equal(cleanText("-5% off", 100).value, "-5% off", "a leading minus before a digit is text, kept");
  assert.equal(cleanText("<img src=x onerror=alert(1)>Name<script>x</script>", 100).value, "Name x");
  const r = parseKspImport(`uin,name,url\n1001,"=1+2 Vacuum",${link(1001)}\n`);
  assert.equal(r.items[0].name, "1+2 Vacuum");
  assert.equal(csvCell("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(csvCell('a "b", c'), '"a ""b"", c"');
});

test("duplicates in one import keep the first row and are reported", () => {
  const r = parseKspImport(`uin,name,url\n1001,Alpha,${link(1001)}\n1001,Beta,${link(1001)}\n`);
  assert.deepEqual([r.items.length, r.items[0].name, r.duplicates], [1, "Alpha", ["1001"]]);
});

test("brand detection is a whole word: Dreamer is not Dreame", () => {
  assert.equal(detectBrand("Dreame L40s Ultra", null), "Dreame");
  assert.equal(detectBrand("Dreamer Pro Gaming Chair", null), null);
  assert.equal(detectBrand("שואב Xiaomi E10", null), "Xiaomi");
  assert.equal(detectBrand("anything", "dyson"), "Dyson");
});

test("JSON input and the downloadable template parse with the same rules", () => {
  const json = JSON.stringify([{ uin: "403196", name: "זוג כריות שטיפה Xiaomi E10", price: 68, url: link(403196) }]);
  assert.equal(parseKspImport(json).items[0].price, 68);
  assert.equal(parseKspImport(JSON.stringify({ items: [{ uin: "1001", name: "AB", url: link(1001) }] })).items.length, 1);
  assert.equal(parseKspImport("{not json").errors[0].field, "file");
  const t = parseKspImport(kspTemplateCsv());
  assert.deepEqual([t.errors.length, t.items.length, t.items[0].external_id], [0, 1, "511966"]);
});

test("size and row limits", () => {
  const many = "uin,name,url\n" + Array.from({ length: KSP_MAX_ROWS + 1 }, (_, i) => `${i + 1000},Item ${i},${link(i + 1000)}`).join("\n");
  assert.equal(parseKspImport(many).errors[0].field, "file");
  assert.equal(parseKspImport("x".repeat(1_000_001)).errors[0].field, "file");
  assert.equal(parseDelimited('a;b\n"1;2";3')[1][0], "1;2");
});

test("offer price policy: stored price always shown with its time, discount only with a higher previous price", () => {
  const h = (n) => new Date(NOW.getTime() - n * 3600_000).toISOString();
  assert.deepEqual(offerPriceView({ price: null, list_price: 120, verified_at: h(1) }, NOW), { status: "none", price: null, listPrice: null, discountPercent: null, checkedAt: null, mayHaveChanged: false }, "no stored price, no price");
  const old = offerPriceView({ price: 100, list_price: 120, verified_at: h(80) }, NOW);
  assert.deepEqual([old.status, old.price, old.mayHaveChanged, old.checkedAt], ["listed", 100, true, h(80)], "old price shown, marked as possibly changed");
  const imp = offerPriceView({ price: 100, list_price: null, verified_at: null, observed_at: h(20) }, NOW);
  assert.deepEqual([imp.status, imp.price, imp.checkedAt, imp.mayHaveChanged], ["listed", 100, h(20), true], "never re-checked: import time shown");
  assert.equal(offerPriceView({ price: 100, list_price: null, verified_at: null }, NOW).checkedAt, null);
  const v = offerPriceView({ price: "100", list_price: "125", verified_at: h(2) }, NOW);
  assert.deepEqual([v.status, v.price, v.listPrice, v.discountPercent, v.mayHaveChanged], ["current", 100, 125, 20, false]);
  assert.equal(offerPriceView({ price: 100, list_price: 100, verified_at: h(2) }, NOW).discountPercent, null);
  assert.equal(offerPriceView({ price: 100, list_price: null, verified_at: h(30) }, NOW).mayHaveChanged, true);
  assert.equal(safeOfferUrl({ provider: "ksp", external_id: "1001", affiliate_url: link(1001) }), link(1001));
  for (const bad of ["https://evil.com/x", link(1002), link(1001, "11111"), link(1001) + "?u=https://evil.com", link(1001) + "#x",
    "https://ksp.co.il.evil.com/appkey/22461/item/1001", "https://ksp.co.il/appkey/22461/item/1001/../../evil", "http://ksp.co.il/appkey/22461/item/1001"])
    assert.equal(safeOfferUrl({ provider: "ksp", external_id: "1001", affiliate_url: bad }), null, bad);
  assert.equal(safeOfferUrl({ provider: "ksp", external_id: "12", affiliate_url: link(12) }), null);
});

test("bulk price update: UIN and price only, links checked when present", () => {
  const r = parseKspPriceUpdate(`uin\tprice\tsale_price\n511966\t4999\t4679\n403356\t58\t\n12\t5\t\n511966\t1\t\n`, { now: NOW, verifiedNow: true });
  assert.deepEqual(r.items.map((i) => [i.external_id, i.price, i.list_price, i.verified_at]), [["511966", 4679, 4999, NOW.toISOString()], ["403356", 58, null, NOW.toISOString()]]);
  assert.deepEqual([r.errors.length, r.duplicates], [1, ["511966"]]);
  assert.equal(parseKspPriceUpdate(`uin,price,url\n1001,10,${link(1002)}\n`).errors[0].field, "affiliate_url");
  assert.equal(parseKspPriceUpdate(`uin,price\n1001,10\n`, { now: NOW }).items[0].verified_at, null, "not verified unless confirmed");
});

test("KSP order report: Hebrew headers and statuses, duplicates, unknown statuses rejected", () => {
  const r = parseKspReport(["מספר הזמנה\tתאריך\tסטטוס\tעמלה\tסכום\tפרמטר", "123456\t01/12/2026 14:20\tממתין\t45.30\t2,479\thome", "123457\t01/12/2026\tשולם\t0\t\t", "123456\t\tבוטל\t\t\t", "123458\t\tהוחזר\t5\t\t"].join("\n"));
  assert.deepEqual(r.items.map((i) => [i.order_id, i.status, i.commission, i.order_amount, i.tracking_param]), [["123456", "pending", 45.3, 2479, "home"], ["123457", "paid", 0, null, null]]);
  assert.equal(r.items[0].ordered_at, "2026-12-01T12:20:00.000Z");
  assert.deepEqual([r.duplicates, r.errors.map((e) => e.field)], [["123456"], ["status"]]);
  assert.equal(parseKspReport("order_id,status,commission\nX9,paid,12.5\n").items[0].commission, 12.5);
});

test("Hebrew quote marks never cut a product name (מ\"ל, ס''מ, stray quotes in a quoted field)", () => {
  // A non-escaping export: a quoted field with a bare quote inside it.
  const csv = `uin,name,price,url\n436066,"משקפת 10x42 מ"מ Bushnell",199,${link(436066)}\n500694,מועך תפו”א 33 ס''מ Naaman,7,${link(500694)}\n`;
  const r = parseKspImport(csv, { now: NOW });
  assert.deepEqual(r.items.map((i) => i.name), ["משקפת 10x42 מ״מ Bushnell", "מועך תפו״א 33 ס״מ Naaman"]);
  // Excel-style escaping still works, and a quote at the end of a quoted field still closes it.
  assert.equal(parseDelimited('a\tb\n1\t"בושם 10 מ""ל"\t')[1][1], 'בושם 10 מ"ל');
  assert.equal(parseDelimited('a,b\n"x, y",2')[1][0], "x, y");
  // A name already cut at the source is flagged, not silently imported as complete.
  const cut = parseKspImport(`uin,name,price,url\n349526,משטח החתלה 58X80 ס,99,${link(349526)}\n`, { now: NOW });
  assert.equal(cut.items.length, 1);
  assert.ok(cut.warnings.some((w) => w.field === "name"));
});
