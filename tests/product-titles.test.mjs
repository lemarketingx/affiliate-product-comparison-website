import test from "node:test";
import assert from "node:assert/strict";
import { productDisplayTitle } from "../lib/dealpilot/product-titles.ts";
import { productsCount, identifiedProductsCount } from "../lib/dealpilot/copy.ts";

test("short Hebrew titles retain only explicitly stated attributes", () => {
  assert.equal(productDisplayTitle("מנהל כבלים Toocki Wire Winder מנהל כבל USB מגן אוזניות עכבר חוטים", "Toocki"), "מארגן כבלים Toocki");
  assert.equal(productDisplayTitle("כבל Baseus מסוג USB-C ל-USB-C, טעינה מהירה 100W/5A לאייפון", "Baseus"), "כבל Baseus USB-C ל־USB-C 100W");
  assert.equal(productDisplayTitle("מטען UGREEN Nexode Air 65W GaN", "UGREEN"), "מטען UGREEN Nexode Air 65W");
  assert.equal(productDisplayTitle("אוזניות Baseus EP10 Bluetooth ANC", "Baseus"), "אוזניות Baseus ANC");
  assert.equal(productDisplayTitle("עכבר אלחוטי UGREEN 5000DPI", "UGREEN"), "עכבר UGREEN אלחוטי 5,000DPI");
});

test("unknown identities are not manufactured", () => {
  assert.equal(productDisplayTitle("מכשיר מקורי מומלץ למטבח", null), "מכשיר מקורי מומלץ למטבח");
  assert.equal(productDisplayTitle("מצלמת דרך 4K", null), "מצלמת דרך 4K");
  assert.ok(!productDisplayTitle("מטען Baseus 25W/65W", "Baseus").includes("25W"));
});

test("power bank listings keep their product type and capacity when they include a cable", () => {
  assert.equal(productDisplayTitle("סוללת גיבוי Baseus 45W, קיבולת 10000mAh, כוללת כבל USB-C", "Baseus"), "סוללה ניידת Baseus USB-C 45W 10,000mAh");
  assert.equal(productDisplayTitle("UGREEN 165W פאוור בנק 25000mAh עם כבלי Type-C מובנים 140W", "UGREEN"), "סוללה ניידת UGREEN USB-C 25,000mAh");
  assert.equal(productDisplayTitle("מטען נייד Vention בנפח 10,000mAh, הספק 22.5W, כולל כבל USB-C מובנה", "Vention"), "סוללה ניידת Vention USB-C 22.5W 10,000mAh");
  assert.equal(productDisplayTitle("כבל UGREEN USB-C לסוללת גיבוי", "UGREEN"), "כבל UGREEN USB-C");
  assert.equal(productDisplayTitle("פאוור בנק Baseus 10000mAh / 20000mAh", "Baseus"), "סוללה ניידת Baseus");
});

test("Hebrew product counts use singular properly", () => {
  assert.equal(productsCount(1), "מוצר אחד");
  assert.equal(productsCount(2), "2 מוצרים");
  assert.equal(identifiedProductsCount(1), "מוצר מזוהה אחד");
});

test("cycling, outdoor, creator and 3D-printing listings get a short type (real catalog titles)", () => {
  const t = productDisplayTitle;
  assert.equal(t("ROCKBROS תאורת אופניים אחורית חכמה עם חיישן בלם, תאורת אופניים אחורית אלומיניום", "ROCKBROS"), "תאורה לאופניים ROCKBROS");
  assert.equal(t("תושבת תאורה קדמית לאופניים ROCKBROS מתכת אלומיניום עם הרחבה למחשב אופניים", "ROCKBROS"), "תושבת לאופניים ROCKBROS");
  assert.equal(t("כפפות אופניים ROCKBROS חצי אצבע קיץ נושמות אנטי החלקה", "ROCKBROS"), "כפפות לרכיבה ROCKBROS");
  assert.equal(t("ROCKBROS 16 ב 1 אופני אופניים רב תיקון סט כלי ערכת Hex", "ROCKBROS"), "ערכת כלים לאופניים ROCKBROS");
  assert.equal(t("Naturehike מזרן מתנפח Ultralight R2.1Air מזרן שינה עם קצף לקמפינג", "Naturehike"), "מזרן לקמפינג Naturehike");
  assert.equal(t("ערכת כלי בישול למחנאות Naturehike, מחבת טיגון ניידת, קומקום מתקפל, לפיקניק", "Naturehike"), "כלי בישול לקמפינג Naturehike");
  assert.equal(t("Ulanzi MT-85 מצלמה אוטומטית טריפוד Magsafe סלפי סטיק", "Ulanzi"), "חצובה Ulanzi MT-85");
  assert.equal(t("Ulanzi VL49 תאורת וידאו LED מלאה בצבע RGB 2500K-9000K", "Ulanzi"), "תאורת צילום Ulanzi VL49");
  assert.equal(t("ערכת חרירים להחלפה מהירה Creality K1/K1C/K1 Max", "Creality"), "חרירים למדפסת תלת־ממד Creality");
  assert.equal(t("CMF Buds Pro 2 עם ביטול רעש פעיל היברידי של 50 dB 6 מיקרופונים HD", "Nothing"), "אוזניות Nothing CMF Buds Pro 2");
  assert.equal(t("Hagibis 2230 M.2 NVMe תיבת SSD USB 3.2 Gen 2", "Hagibis"), "מארז לכונן SSD Hagibis");
  assert.equal(t("Edifier ES20 רמקול Bluetooth נייד רמקול אלחוטי IP67", "Edifier"), "רמקול Edifier");
});

test("bike-only and Hebrew-substring words do not mislabel other products", () => {
  const t = productDisplayTitle;
  // "מנעול קפיצה" is a mistranslated jump starter, not a lock.
  assert.ok(!t("מנעול קפיצה Baseus 600A 6000mAh מטען סוללת רכב למצבי חירום", "Baseus").startsWith("מנעול"));
  // "היברידיות" contains "ידיות"; "למזרן" contains "מזרן"; "תיקון" starts with "תיק".
  assert.equal(t("אוזניות אלחוטיות HAYLOU S40 ANC Bluetooth 6.0 היברידיות", "Haylou"), "אוזניות Haylou אלחוטי ANC");
  assert.ok(t("UGREEN CAT 6 כבל Ethernet 1000Mbps למזרן מודם", "UGREEN").startsWith("כבל"));
  // A car sunshade that mentions sunglasses is not sunglasses.
  assert.ok(!t("המכונית baseus מגן רוח צל שמש כיסוי חזית חלון משקפי שמש קיץ", "Baseus").startsWith("משקפי"));
  // A dock with an SSD bay stays a hub.
  assert.ok(t("UGREEN רכזת USB ותחנת עגינה ל-Mac Mini M4, מארז M.2 NVMe SSD 10Gbps", "UGREEN").startsWith("רכזת USB"));
  assert.ok(!t("מצית מיני נייד מסוג Essager 2 ב-1 מתאם", "ESSAGER").startsWith("מתאם"));
});

test("top sellers: trackers, lighters and earbud model names (real catalog titles)", () => {
  const t = productDisplayTitle;
  assert.equal(t("UGREEN【תאימות מערכת כפולה】מציא חכם עבור Apple Find My (iOS) ו- Find Hub App (Android) כרטיס מעקב Bluetooth", "UGREEN"), "תג מעקב UGREEN");
  assert.equal(t("מצית מיני נייד מסוג Essager 2 ב-1 עם פונקציית ניפוח אוויר, מתאם USB-C לבטיחות בחוץ", "ESSAGER"), "מצית ESSAGER");
  assert.equal(t("אוזניות Baseus Bowie MC2 AIR Clip-on TWS, אוזניות אלחוטיות עם קליפס לאוזן", "Baseus"), "אוזניות Baseus Bowie MC2 AIR אלחוטי");
  assert.equal(t("אוזניות אלחוטיות QCY MeloBuds N70 עם ביטול רעשים אדפטיבי (ANC), Bluetooth 6.0", "QCY"), "אוזניות QCY MeloBuds N70 אלחוטי ANC");
  assert.ok(!/\s{2}/.test(t("Qcy melobuds אוזניות אלחוטיות ANC", "QCY")));
});
