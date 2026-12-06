// Pure filtering, search and pagination for the public catalog pages.
import { CATALOG_POLICY } from "./catalog-build.ts";

export type SortKey = "popular" | "orders" | "price-asc" | "price-desc";
export const SORTS: { key: SortKey; label: string }[] = [
  { key: "popular", label: "מומלץ (טכנולוגיה קודם)" },
  { key: "orders", label: "הכי הרבה מכירות מדווחות" },
  { key: "price-asc", label: "מחיר: מהנמוך לגבוה" },
  { key: "price-desc", label: "מחיר: מהגבוה לנמוך" },
];
export type ViewParams = { q: string; cat: string; sort: SortKey; page: number; tax?: "" | "exempt"; brand?: string; min?: number; max?: number; market?: "il" | "abroad" };
type Item = { title: string; categorySlug: string; orders: number | null; price: string | null; shopName?: string | null };

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v);
export function parseViewParams(raw: Record<string, unknown>, validCats: readonly string[], validBrands: readonly string[] = []): ViewParams {
  const q = String(one(raw.q) ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const catRaw = String(one(raw.cat) ?? "");
  const sortRaw = String(one(raw.sort) ?? "");
  const pageRaw = Number(one(raw.page));
  const brandRaw = String(one(raw.brand) ?? "");
  const bound = (v: unknown) => {
    const n = Number(String(one(v) ?? "").replace(/[₪,\s]/g, ""));
    return String(one(v) ?? "").trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Math.round(n) : undefined;
  };
  let min = bound(raw.min), max = bound(raw.max);
  if (min !== undefined && max !== undefined && min > max) [min, max] = [max, min];
  return {
    q,
    cat: validCats.includes(catRaw) ? catRaw : "",
    sort: (SORTS.some((s) => s.key === sortRaw) ? sortRaw : "popular") as SortKey,
    page: Number.isSafeInteger(pageRaw) && pageRaw >= 1 && pageRaw <= 10000 ? pageRaw : 1,
    tax: one(raw.tax) === "exempt" ? "exempt" : "",
    // Present only when valid, so callers without brands see the original shape.
    ...(validBrands.includes(brandRaw) ? { brand: brandRaw } : {}),
    // A price range is present only when given; it filters on the shown (current) price.
    ...(min !== undefined && min > 0 ? { min } : {}),
    ...(max !== undefined ? { max } : {}),
    ...(one(raw.market) === "il" || one(raw.market) === "abroad" ? { market: one(raw.market) as "il" | "abroad" } : {}),
  };
}

export const TECH_SLUG = "tech";
/** Technology first, existing order kept inside each group. */
const techCmp = (a: { categorySlug?: string | null }, b: { categorySlug?: string | null }) =>
  Number(b.categorySlug === TECH_SLUG) - Number(a.categorySlug === TECH_SLUG);
export function techFirst<T extends { categorySlug?: string | null }>(items: readonly T[]): T[] {
  return [...items].sort(techCmp);
}

const norm = (s: string) =>
  s.toLocaleLowerCase("he").replace(/[֑-ׇ]/g, "").replace(/[״׳"'`]/g, "").replace(/\s+/g, " ").trim();

export function filterCatalog<T extends Item>(items: readonly T[], p: ViewParams, perPage: number = CATALOG_POLICY.perPage) {
  const words = norm(p.q).split(" ").filter(Boolean);
  const price = (it: Item) => (it.price !== null && it.price !== "" && Number.isFinite(Number(it.price)) ? Number(it.price) : NaN);
  const ranged = p.min !== undefined || p.max !== undefined;
  const rows = items.filter(
    (it) =>
      (!p.cat || it.categorySlug === p.cat) &&
      words.every((w) => norm(it.title + " " + (it.shopName ?? "")).includes(w)) &&
      // With a price range, an item without a current price is left out rather than guessed.
      (!ranged || (Number.isFinite(price(it)) && (p.min === undefined || price(it) >= p.min) && (p.max === undefined || price(it) <= p.max))),
  );
  // Owner decision 2026-12-06: browsing without search words or a category shows technology first,
  // keeping the existing order inside each group (Array.prototype.sort is stable).
  if (p.sort === "popular" && !words.length && !p.cat) rows.sort(techCmp);
  if (p.sort === "orders") rows.sort((a, b) => (b.orders ?? -1) - (a.orders ?? -1));
  if (p.sort === "price-asc") rows.sort((a, b) => price(a) - price(b));
  if (p.sort === "price-desc") rows.sort((a, b) => price(b) - price(a));
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(p.page, pages);
  const start = (page - 1) * perPage;
  return { items: rows.slice(start, start + perPage), total, page, pages, start, perPage };
}

/** Compact page list: 1 … 4 5 [6] 7 8 … 20 */
export function pageWindow(page: number, pages: number, radius = 2): (number | "gap")[] {
  const out: (number | "gap")[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= radius) out.push(i);
    else if (out[out.length - 1] !== "gap") out.push("gap");
  }
  return out;
}

export function viewHref(base: string, p: Partial<ViewParams>, lockedCat = false): string {
  const sp = new URLSearchParams();
  if (p.q) sp.set("q", p.q);
  if (p.brand) sp.set("brand", p.brand);
  if (p.cat && !lockedCat) sp.set("cat", p.cat);
  if (p.sort && p.sort !== "popular") sp.set("sort", p.sort);
  if (p.tax === "exempt") sp.set("tax", "exempt");
  if (p.min !== undefined) sp.set("min", String(p.min));
  if (p.max !== undefined) sp.set("max", String(p.max));
  if (p.market) sp.set("market", p.market);
  if (p.page && p.page > 1) sp.set("page", String(p.page));
  const qs = sp.toString();
  return base + (qs ? "?" + qs : "");
}
