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
