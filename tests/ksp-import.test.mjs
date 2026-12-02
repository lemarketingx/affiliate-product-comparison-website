import test from "node:test";
import assert from "node:assert/strict";
import { parseKspImport, parsePrice, parseDelimited, validateAffiliateUrl, validateImageUrl, detectBrand, cleanText, csvCell, kspTemplateCsv, KSP_MAX_ROWS } from "../lib/providers/ksp/import.ts";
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

test("offer price policy: verified and recent, discount only with a higher previous price", () => {
  const h = (n) => new Date(NOW.getTime() - n * 3600_000).toISOString();
  assert.equal(offerPriceView({ price: 100, list_price: null, verified_at: null }, NOW).status, "unverified");
  assert.equal(offerPriceView({ price: 100, list_price: 120, verified_at: h(80) }, NOW, 72).price, null, "stale price withheld");
  const v = offerPriceView({ price: "100", list_price: "125", verified_at: h(2) }, NOW, 72);
  assert.deepEqual([v.status, v.price, v.listPrice, v.discountPercent, v.mayHaveChanged], ["current", 100, 125, 20, false]);
  assert.equal(offerPriceView({ price: 100, list_price: 100, verified_at: h(2) }, NOW).discountPercent, null);
  assert.equal(offerPriceView({ price: 100, list_price: null, verified_at: h(30) }, NOW, 72).mayHaveChanged, true);
  assert.equal(safeOfferUrl({ provider: "ksp", affiliate_url: link(1) }), link(1));
  assert.equal(safeOfferUrl({ provider: "ksp", affiliate_url: "https://evil.com/x" }), null);
});
