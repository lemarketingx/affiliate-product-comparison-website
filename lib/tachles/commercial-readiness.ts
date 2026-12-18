// Commercial readiness metrics for the admin. Pure: it formats what it is given. A figure that cannot be measured
// is null and is shown as "לא ידוע", never as zero.
export type Metric = { key: string; label: string; value: number | null; of?: number | null; note: string };
export type ReadinessInput = {
  items: { price: string | null; priceStatus?: "current" | "stale" | "unknown"; image?: string | null; categorySlug: string }[] | null;
  link: { published: number; checked: number; ok: number; broken: number } | null;
  specs: Record<string, number> | null;
  fit: { verified: number; possible: number } | null;
  baskets: { full: number; partial: number; planning: number; none: number } | null;
  events: { search: number | null; noResults: number | null; noSolution: number | null } | null;
  minPricedPerCategory?: number;
};

const known = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) ? n : null);

export function buildReadiness(i: ReadinessInput): Metric[] {
  const m: Metric[] = [];
  const items = i.items;
  const total = items ? items.length : null;
  m.push({ key: "valid_price", label: "מוצרים עם מחיר תקף", value: items ? items.filter((x) => x.price && x.priceStatus === "current").length : null, of: total, note: "מחיר שהספק החזיר ושעדיין בתוך חלון הרענון" });
  m.push({ key: "stale_price", label: "מוצרים עם מחיר ישן", value: items ? items.filter((x) => x.price === null && x.priceStatus === "stale").length : null, of: total, note: "מחיר שהוסתר כי עבר את הגיל המותר" });
  m.push({ key: "no_price", label: "מוצרים בלי מחיר", value: items ? items.filter((x) => !x.price && x.priceStatus !== "stale").length : null, of: total, note: "ממתינים לבדיקת מחיר" });
  m.push({ key: "links_ok", label: "קישורים תקינים", value: i.link ? i.link.ok : null, of: i.link ? i.link.published : null, note: "נבדק על ידי בדיקת הקישורים. מוצר שלא נבדק אינו נספר כתקין" });
  m.push({ key: "links_broken", label: "קישורים שבורים", value: i.link ? i.link.broken : null, of: i.link ? i.link.checked : null, note: "מתוך הקישורים שנבדקו" });
  m.push({ key: "images_present", label: "מוצרים עם כתובת תמונה", value: items ? items.filter((x) => x.image && x.image.length > 8).length : null, of: total, note: "קיימת כתובת. טעינה בפועל לא נבדקת כאן" });
  m.push({ key: "images_missing", label: "תמונות חסרות", value: items ? items.filter((x) => !x.image || x.image.length <= 8).length : null, of: total, note: "אין כתובת תמונה" });
  m.push({ key: "images_loading", label: "תמונות שנטענות בפועל", value: null, note: "לא נמדד: אין בדיקת טעינה אוטומטית (ספקים חסומים בסביבת הפיתוח)" });
  m.push({ key: "specs_verified", label: "מפרטים מאומתים", value: i.specs ? (i.specs.verified ?? 0) : null, of: i.specs ? Object.values(i.specs).reduce((a, b) => a + b, 0) : null, note: "אומתו מול מקור מצוין. לא מאומת אינו נספר" });
  m.push({ key: "fit_verified", label: "התאמות מאומתות (יצרן)", value: i.fit ? i.fit.verified : null, note: "מק״ט היצרן או אישור מנהל" });
  m.push({ key: "fit_seller", label: "התאמות לפי הצהרת מוכר", value: i.fit ? i.fit.possible : null, note: "המוכר מציין את הדגם. לא אימות יצרן" });
  m.push({ key: "basket_full", label: "פרויקטים עם סל רכישה מלא", value: i.baskets ? i.baskets.full : null, of: i.baskets ? i.baskets.full + i.baskets.partial + i.baskets.planning + i.baskets.none : null, note: "תבניות שכל רכיב חובה בהן יש מחיר טרי, מפרט ותאימות מאומתים" });
  m.push({ key: "basket_partial", label: "פרויקטים עם סל חלקי", value: i.baskets ? i.baskets.partial : null, of: i.baskets ? i.baskets.full + i.baskets.partial + i.baskets.planning + i.baskets.none : null, note: "חלק מהרכיבים ניתנים לקנייה" });
  m.push({ key: "searches_unresolved", label: "חיפושים ללא פתרון", value: i.events ? known(i.events.noResults) : null, of: i.events ? known(i.events.search) : null, note: "ספירה אנונימית, 30 ימים. כולל דפי דגם בלי מוצרים" });
  m.push({ key: "projects_no_solution", label: "פרויקטים שהסתיימו בלי פתרון", value: i.events ? known(i.events.noSolution) : null, note: "30 ימים" });
  const min = i.minPricedPerCategory ?? 3;
  let notReady: number | null = null;
  let cats: number | null = null;
  if (items) {
    const by = new Map<string, number>();
    for (const x of items) by.set(x.categorySlug, (by.get(x.categorySlug) ?? 0) + (x.price && x.priceStatus === "current" ? 1 : 0));
    cats = by.size; notReady = [...by.values()].filter((n) => n < min).length;
  }
  m.push({ key: "categories_not_ready", label: "קטגוריות שאינן מוכנות לציבור", value: notReady, of: cats, note: `פחות מ-${min} מוצרים עם מחיר תקף` });
  return m;
}

export const show = (v: number | null, of?: number | null) => (v === null ? "לא ידוע" : of === undefined || of === null ? String(v) : `${v} מתוך ${of}`);
