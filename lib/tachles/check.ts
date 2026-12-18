// CHECK engine (pure): judge whether a price is good from the history WE measured.
// No user-entered competitor price is ever required. Too little data => an explicit "cannot tell".
import type { PriceHistory } from "../catalog-store/price-view.ts";

export type Verdict = "at_low" | "near_low" | "typical" | "above_typical" | "insufficient_data" | "no_current_price";
export const MIN_CHECKS = 5;
export const MIN_SPAN_DAYS = 7;

export type PriceStats = { checks: number; spanDays: number; min: number; max: number; median: number; current: number | null };
export type CheckResult = { verdict: Verdict; stats: PriceStats | null; headline: string; detail: string; savingVsMedian: number | null };

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Accepts an AliExpress product link (item page or productIds query) and returns its numeric id; null otherwise. */
export function productIdFromLink(raw: string): string | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.toLowerCase();
  if (!/(^|\.)aliexpress\.(com|us)$/.test(host) && host !== "s.click.aliexpress.com" && host !== "a.aliexpress.com") return null;
  const m = u.pathname.match(/\/item\/(?:[^/]*\/)?(\d{6,24})\.html/) ?? u.pathname.match(/\/(\d{10,24})\.html/);
  const q = u.searchParams.get("productIds") ?? u.searchParams.get("productId");
  const id = m?.[1] ?? (q && /^\d{6,24}$/.test(q) ? q : null);
  return id;
}

export function judgePrice(history: PriceHistory | null, current: number | null): CheckResult {
  if (current === null || !(current > 0))
    return { verdict: "no_current_price", stats: null, savingVsMedian: null, headline: "אין כרגע מחיר עדכני לבדיקה",
      detail: "המחיר האחרון שנמדד ישן מדי או חסר, ולכן איננו קובעים אם הוא משתלם. בדקו את המחיר באתר המוכר." };
  if (!history || history.checks < MIN_CHECKS)
    return { verdict: "insufficient_data", stats: null, savingVsMedian: null, headline: "אין מספיק נתונים כדי לקבוע אם המחיר משתלם",
      detail: `נמדדו ${history?.checks ?? 0} בדיקות מחיר. כדי לשפוט אנחנו צריכים לפחות ${MIN_CHECKS} בדיקות על פני ${MIN_SPAN_DAYS} ימים. המחיר המוצג הוא מחיר נוכחי בלבד.` };
  const spanDays = (Date.parse(history.last) - Date.parse(history.first)) / 86_400_000;
  const prices = history.points.map((p) => p.price);
  const stats: PriceStats = { checks: history.checks, spanDays, min: history.min, max: history.max, median: median(prices), current };
  if (spanDays < MIN_SPAN_DAYS)
    return { verdict: "insufficient_data", stats, savingVsMedian: null, headline: "אין מספיק נתונים כדי לקבוע אם המחיר משתלם",
      detail: `הבדיקות שלנו מכסות ${Math.floor(spanDays)} ימים בלבד (נדרשים ${MIN_SPAN_DAYS}). טווח עד כה: ${history.min}–${history.max}.` };
  const saving = stats.median - current;
  if (current <= stats.min * 1.02)
    return { verdict: "at_low", stats, savingVsMedian: Math.max(0, saving), headline: "המחיר קרוב לנמוך ביותר שמדדנו",
      detail: "זה לא מבטיח שאין מחיר זול יותר בחנות אחרת או בעתיד. המדידה היא רק מההיסטוריה שלנו." };
  if (current <= stats.median * 0.98)
    return { verdict: "near_low", stats, savingVsMedian: saving, headline: "המחיר נמוך מהמחיר האופייני שמדדנו", detail: "מתחת לחציון של הבדיקות בתקופה." };
  if (current <= stats.median * 1.05)
    return { verdict: "typical", stats, savingVsMedian: 0, headline: "המחיר בטווח האופייני", detail: "לא זול במיוחד ולא יקר במיוחד לפי ההיסטוריה שלנו." };
  return { verdict: "above_typical", stats, savingVsMedian: null, headline: "המחיר גבוה מהאופייני בתקופה שנמדדה",
    detail: "אם אין דחיפות, אפשר להוסיף למעקב מחיר ולחכות." };
}
