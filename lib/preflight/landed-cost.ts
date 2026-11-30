import { calculateBasketCost } from "./basket-cost.ts";
import type { TaxConfig } from "./import-tax.ts";

export type CostLineState = "known" | "user" | "not_computed";
export type CostLine = { id: string; label: string; amount: number | null; state: CostLineState; note?: string };
export type LandedCostInput = {
  /** AliExpress supplier price in ILS (from the API) or typed by the visitor. */
  itemPriceILS: number | null;
  itemFromApi?: boolean;
  shippingILS: number | null;
  accessories: { label: string; priceILS: number | null; sameShipment?: boolean }[];
  /** USD→ILS rate typed by the visitor (needed to compare with a USD threshold). */
  vatPaid?: boolean;
  insuranceILS?: number | null;
  handlingILS?: number | null;
  usdIlsRate: number | null;
  /** Israeli price: owner-entered (with source) or typed by the visitor. */
  israelPrice: { priceILS: number; origin: "owner" | "visitor"; label: string } | null;
};
export type LandedCostResult = {
  lines: CostLine[];
  /** Sum of computed lines. */
  subtotal: number;
  /** True only when every line was computed. */
  complete: boolean;
  /** Estimated gap vs Israel; null when we cannot honestly compute it. */
  gap: number | null;
  gapReason: string | null;
  missing: string[];
};

const money = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
const round = (n: number) => Math.round(n * 100) / 100;

export function landedCost(input: LandedCostInput, tax: TaxConfig): LandedCostResult {
  const lines: CostLine[] = [];
  const missing: string[] = [];
  if (money(input.itemPriceILS) && input.itemPriceILS > 0)
    lines.push({ id: "item", label: "מחיר המוצר באליאקספרס", amount: round(input.itemPriceILS), state: input.itemFromApi ? "known" : "user", note: input.itemFromApi ? "מחיר ספק מה־API. המחיר בקופה עשוי להשתנות." : undefined });
  else {
    lines.push({ id: "item", label: "מחיר המוצר באליאקספרס", amount: null, state: "not_computed", note: "הזינו מחיר." });
    missing.push("מחיר המוצר");
  }
  if (money(input.shippingILS))
    lines.push({ id: "shipping", label: "משלוח לישראל", amount: round(input.shippingILS), state: "user" });
  else {
    lines.push({ id: "shipping", label: "משלוח לישראל", amount: null, state: "not_computed", note: "המשלוח מופיע בעמוד התשלום. הזינו אותו (0 אם חינם)." });
    missing.push("משלוח");
  }
  input.accessories.forEach((a, i) => {
    if (money(a.priceILS))
      lines.push({ id: "acc-" + i, label: a.label, amount: round(a.priceILS), state: "user" });
    else {
      lines.push({ id: "acc-" + i, label: a.label, amount: null, state: "not_computed", note: "אביזר חובה שלא בקופסה. הזינו מחיר, או 0 אם יש לכם." });
      missing.push(a.label);
    }
  });

  const insurance = input.insuranceILS === undefined ? 0 : input.insuranceILS;
  const handling = input.handlingILS === undefined ? 0 : input.handlingILS;
  for (const [id, label, value] of [["insurance", "ביטוח משלוח", insurance], ["handling", "עמלות טיפול", handling]] as const) {
    if (money(value)) {
      if (value > 0) lines.push({ id, label, amount: round(value), state: "user" });
    } else {
      lines.push({ id, label, amount: null, state: "not_computed", note: "הזינו סכום או 0." });
      missing.push(label);
    }
  }
  const basket = calculateBasketCost({
    unitPriceILS: lines[0].amount ?? 0,
    quantity: 1,
    discountILS: 0,
    otherGoodsILS: input.accessories.reduce((sum, a) => sum + (a.sameShipment !== false && money(a.priceILS) ? round(a.priceILS) : 0), 0),
    shippingILS: lines[1].amount,
    insuranceILS: insurance,
    handlingILS: handling,
    usdIlsRate: input.usdIlsRate,
  }, tax);
  const amount = missing.length || basket.estimatedVAT === null ? null : input.vatPaid ? 0 : basket.estimatedVAT;
  lines.push({
    id: "tax",
    label: input.vatPaid ? "מע״מ נוסף בעת היבוא" : "מע״מ משוער ביבוא אישי",
    amount,
    state: amount === null ? "not_computed" : "known",
    note: input.vatPaid && amount !== null ? "המע״מ כבר כלול במחיר שהוזן." : basket.message,
  });
  if (amount === null) missing.push(!input.usdIlsRate ? "שער דולר" : "מס יבוא");
  const subtotal = round(lines.reduce((s, l) => s + (l.amount ?? 0), 0));
  const complete = lines.every((l) => l.state !== "not_computed");
  let gap: number | null = null;
  let gapReason: string | null = null;
  if (!input.israelPrice || !money(input.israelPrice.priceILS) || input.israelPrice.priceILS <= 0)
    gapReason = "אין מחיר ישראלי עם מקור, ולכן לא מוצג פער.";
  else if (!complete) gapReason = "חסרים רכיבים בעלות הכוללת: " + missing.join(", ") + ". לכן לא מוצג פער.";
  else gap = round(input.israelPrice.priceILS - subtotal);
  return { lines, subtotal, complete, gap, gapReason, missing };
}
