// URL state of the Israeli (KSP) catalog: search, filters, sort and page live in the query string, so
// every result page can be shared, bookmarked and reloaded. Pure (unit tested).
import { isTcSlug } from "./taxonomy.ts";

export const OFFER_PAGE_SIZE = 48;
export const OFFER_SORTS = [
  ["relevance", "רלוונטיות"],
  ["price_asc", "מחיר: מהנמוך לגבוה"],
  ["price_desc", "מחיר: מהגבוה לנמוך"],
  ["discount", "שיעור הנחה"],
  ["new", "חדשים באתר"],
] as const;
export type OfferSort = (typeof OFFER_SORTS)[number][0];

export type OfferQuery = {
  q: string; tc: string | null; cat: string | null; brand: string | null;
  min: number | null; max: number | null; sale: boolean; sort: OfferSort; page: number;
};

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const clean = (v: string, max: number) => v.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const money = (v: string) => {
  const n = Number(v.replace(/[,₪\s]/g, ""));
  return v.trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Math.round(n) : null;
};

export function parseOfferQuery(sp: Raw): OfferQuery {
  let min = money(one(sp.min)), max = money(one(sp.max));
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  const sort = OFFER_SORTS.some(([s]) => s === one(sp.sort)) ? (one(sp.sort) as OfferSort) : "relevance";
  const page = Number(one(sp.page));
  return {
    q: clean(one(sp.q), 100),
    tc: isTcSlug(one(sp.tc)) ? one(sp.tc) : null,
    cat: clean(one(sp.sub), 80) || null,
    brand: clean(one(sp.brand), 60) || null,
    min, max,
    sale: one(sp.sale) === "1",
    sort,
    page: Number.isInteger(page) && page >= 1 && page <= 5000 ? page : 1,
  };
}

/** The query string for a state; defaults are omitted so equal states share one URL. */
export function offerQueryHref(base: string, q: OfferQuery, over: Partial<OfferQuery> = {}, extra: Record<string, string> = {}) {
  const s = { ...q, ...over };
  const sp = new URLSearchParams(extra);
  if (s.q) sp.set("q", s.q);
  if (s.tc) sp.set("tc", s.tc);
  if (s.tc && s.cat) sp.set("sub", s.cat);
  if (s.brand) sp.set("brand", s.brand);
  if (s.min !== null) sp.set("min", String(s.min));
  if (s.max !== null) sp.set("max", String(s.max));
  if (s.sale) sp.set("sale", "1");
  if (s.sort !== "relevance") sp.set("sort", s.sort);
  if (s.page > 1) sp.set("page", String(s.page));
  const qs = sp.toString();
  return base + (qs ? "?" + qs : "");
}

/** True when the page shows the unfiltered first page (the only state worth indexing). */
export const isCanonicalOfferQuery = (q: OfferQuery) =>
  !q.q && !q.tc && !q.cat && !q.brand && q.min === null && q.max === null && !q.sale && q.sort === "relevance" && q.page === 1;

/** Numbered pages around the current one: 1 … 4 5 [6] 7 8 … 40 */
export function pageWindow(page: number, pages: number, span = 2): (number | "…")[] {
  const out: (number | "…")[] = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= span) out.push(p);
    else if (out[out.length - 1] !== "…") out.push("…");
  }
  return out;
}
