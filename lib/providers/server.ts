import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { rpc, storeConfigured } from "../catalog-store/server";
import { type AdminOffer, type Offer, OFFER_PRICE_MAX_AGE_HOURS } from "./offers";
import { OFFER_PAGE_SIZE, type OfferQuery } from "./catalog-query";
import { PRIORITY_TC } from "./taxonomy";
import type { KspOfferInput, KspPriceUpdate, KspReportRow } from "./ksp/import";

const OFFERS_TAG = "dealpilot-provider-offers";

/** KSP is visible in Preview and locally; in production only after DEALPILOT_KSP_PUBLIC=true. */
export function kspPublic(env: Record<string, string | undefined> = process.env) {
  return env.VERCEL_ENV !== "production" || env.DEALPILOT_KSP_PUBLIC === "true";
}

/** Days without a price refresh used for admin warnings only. Published offers remain visible. */
export const OFFER_PAUSE_DAYS = (() => {
  const n = Number(process.env.DEALPILOT_OFFER_PAUSE_DAYS);
  return Number.isInteger(n) && n >= 1 && n <= 365 ? n : 14;
})();
export const OFFER_ALERT_DAYS = Math.min(7, OFFER_PAUSE_DAYS);

export type OfferPage<T> = { items: T[]; total: number };
export type OfferFacets = {
  tc: Record<string, number>; cat: [string, number][]; brand: [string, number][]; sale: number; total: number;
  price_updated_min: string | null; price_updated_max: string | null;
};
const EMPTY_FACETS: OfferFacets = { tc: {}, cat: [], brand: [], sale: 0, total: 0, price_updated_min: null, price_updated_max: null };

function queryArgs(q: Partial<OfferQuery>, limit = OFFER_PAGE_SIZE) {
  const size = Math.max(1, Math.min(100, Math.trunc(limit)));
  return {
    q: q.q ?? "", tc: q.tc ?? "", cat: q.cat ?? "", brand: q.brand ?? "", min: q.min ?? null, max: q.max ?? null,
    sale: q.sale ?? false, sort: q.sort ?? "relevance", limit: size, offset: ((q.page ?? 1) - 1) * size, pause_days: OFFER_PAUSE_DAYS,
    // The database applies it only to browse views (no search words, no category, no price sort).
    prefer: PRIORITY_TC,
  };
}
const cachedPage = unstable_cache(
  async (json: string) => (await rpc("dp_offers_public_page", JSON.parse(json))) as OfferPage<Offer>,
  ["dp-ksp-page-v3", process.env.DEALPILOT_CACHE_NAMESPACE ?? "default"],
  { revalidate: 600, tags: [OFFERS_TAG] },
);
const cachedFacets = unstable_cache(
  async (json: string) => (await rpc("dp_offers_public_facets", JSON.parse(json))) as OfferFacets,
  ["dp-ksp-facets-v2", process.env.DEALPILOT_CACHE_NAMESPACE ?? "default"],
  { revalidate: 1800, tags: [OFFERS_TAG] },
);

/** One page of published, priced offers. Never throws: a problem shows no offers, not an error. */
export async function getOfferPage(q: Partial<OfferQuery> = {}, limit = OFFER_PAGE_SIZE): Promise<OfferPage<Offer>> {
  if (!storeConfigured() || !kspPublic()) return { items: [], total: 0 };
  try {
    const page = await cachedPage(JSON.stringify(queryArgs(q, limit)));
    return Array.isArray(page?.items) ? { items: page.items.filter((o) => o.provider === "ksp"), total: Number(page.total) || 0 } : { items: [], total: 0 };
  } catch { return { items: [], total: 0 }; }
}

/** Filter-bar counts for the same query (each facet ignores its own filter). */
export async function getOfferFacets(q: Partial<OfferQuery> = {}): Promise<OfferFacets> {
  if (!storeConfigured() || !kspPublic()) return EMPTY_FACETS;
  try {
    const a = queryArgs(q);
    return (await cachedFacets(JSON.stringify({ q: a.q, tc: a.tc, brand: a.brand, sale: a.sale, pause_days: a.pause_days }))) ?? EMPTY_FACETS;
  } catch { return EMPTY_FACETS; }
}

/** Kept for existing callers: the newest offers (first page). */
export async function getPublicOffers(limit = 48): Promise<Offer[]> {
  return (await getOfferPage({ sort: "relevance" }, limit)).items;
}

// A purchase link must resolve for any published offer, on any page, and not from a stale cache.
export async function getPublicOfferById(id: string): Promise<Offer | null> {
  if (!storeConfigured() || !kspPublic() || !/^\d{4,12}$/.test(id)) return null;
  try {
    const page = (await rpc("dp_offers_public_page", { external_id: id, limit: 1, pause_days: OFFER_PAUSE_DAYS })) as OfferPage<Offer>;
    return page.items?.find((o) => o.provider === "ksp" && o.external_id === id) ?? null;
  } catch { return null; }
}

export type AdminOfferQuery = { page?: number; q?: string; status?: string; tc?: string; issue?: string };
export const ADMIN_PAGE_SIZE = 100;
export async function adminOfferPage(input: AdminOfferQuery = {}): Promise<OfferPage<AdminOffer>> {
  const page = Math.max(1, Math.min(5000, Math.trunc(input.page ?? 1)));
  return (await rpc("dp_offers_admin_page", { q: input.q ?? "", status: input.status ?? "", tc: input.tc ?? "", issue: input.issue ?? "",
    limit: ADMIN_PAGE_SIZE, offset: (page - 1) * ADMIN_PAGE_SIZE, alert_days: OFFER_ALERT_DAYS })) as OfferPage<AdminOffer>;
}

export type CatalogHealth = {
  total: number; published: number; draft: number; disabled: number; eligible: number; no_price: number; no_image: number; stale: number; paused: number;
  oldest_published_price: string | null; newest_price: string | null; held: Record<string, number>; brands: number;
  by_category: { tc: string; total: number; published: number; draft: number; disabled: number; avg_commission_percent: number | null }[];
};
export async function catalogHealth() {
  return (await rpc("dp_offer_catalog_health", { alert_days: OFFER_ALERT_DAYS, pause_days: OFFER_PAUSE_DAYS })) as CatalogHealth;
}

/** Publishes eligible drafts in batches until none are left or the time budget is spent. */
export async function publishEligible(budgetMs = 20_000) {
  const started = Date.now();
  type Batch = { published: number; held: Record<string, number>; remaining_eligible: number };
  let published = 0;
  let last: Batch;
  do {
    last = (await rpc("dp_offer_publish_eligible", { provider: "ksp", limit: 5000 })) as Batch;
    published += last.published;
  } while (last.published > 0 && last.remaining_eligible > 0 && Date.now() - started < budgetMs);
  revalidateTag(OFFERS_TAG, { expire: 0 });
  return { published, held: last.held, remaining_eligible: last.remaining_eligible };
}

export async function adminOffers() {
  return (await rpc("dp_offers_admin", { provider: "ksp", limit: 1000 })) as AdminOffer[];
}

export type OfferSummary = {
  providers: { provider: string; draft: number; published: number; disabled: number; needs_price_check: number; verification_expired: number; last_import: string | null }[];
  recent: { id: number; created_at: string; provider: string; action: string; count: number; detail: Record<string, unknown> | null }[];
  revenue: { provider: string; orders: number; pending_orders: number; paid_orders: number; canceled_orders: number; commission_pending: number; commission_paid: number; commission_canceled: number; last_order: string | null }[];
  clicks_30d: Record<string, number>;
};
export async function offerSummary() {
  return (await rpc("dp_offer_summary", { max_age_hours: OFFER_PRICE_MAX_AGE_HOURS })) as OfferSummary;
}

export async function saveOffers(items: KspOfferInput[], dataSource: "manual" | "csv" | "paste" | "json") {
  const r = (await rpc("dp_offer_upsert", { provider: "ksp", data_source: dataSource, items })) as { inserted: number; updated: number };
  revalidateTag(OFFERS_TAG, { expire: 0 });
  return r;
}

export async function setOfferStatus(ids: string[], status: "draft" | "published" | "disabled") {
  const r = (await rpc("dp_offer_set_status", { provider: "ksp", ids, status, max_age_hours: OFFER_PRICE_MAX_AGE_HOURS })) as { changed: number; requested: number };
  revalidateTag(OFFERS_TAG, { expire: 0 });
  return r;
}

export async function updateOfferPrices(items: KspPriceUpdate[]) {
  const r = (await rpc("dp_offer_update_prices", { provider: "ksp", items })) as { updated: number; not_found: string[] };
  revalidateTag(OFFERS_TAG, { expire: 0 });
  return r;
}

export async function saveReports(items: KspReportRow[]) {
  return (await rpc("dp_report_upsert", { provider: "ksp", items })) as { inserted: number; updated: number };
}

export async function logOfferErrors(count: number, detail: unknown) {
  try {
    await rpc("dp_offer_log_error", { provider: "ksp", count, detail });
  } catch {}
}

export async function recordOfferClick(externalId: string, source: string, page: string) {
  try {
    await rpc("dp_record_offer_click", { provider: "ksp", external_id: externalId, source, page });
  } catch {}
}

export type ClickReport = {
  days: number; total: number; by_provider: Record<string, number>;
  by_page: { page: string; clicks: number }[]; by_category: { category: string; clicks: number }[];
  top_products: { provider: string; product_id: string; name: string | null; category: string | null; clicks: number }[];
  by_day: { day: string; clicks: number }[];
};
/** Outbound clicks by provider, source page, category and product (admin only). A click is not a sale. */
export async function clickReport(days = 30) {
  return (await rpc("dp_click_report", { days })) as ClickReport;
}

/** Anonymous listing/product view, aggregated per day. Never throws; no IP, cookie or user agent is stored. */
export async function recordView(page: string, productId = "") {
  if (!storeConfigured()) return;
  try {
    await rpc("dp_record_view", { page, product_id: productId });
  } catch {}
}

export type PerformanceReport = {
  days: number;
  clicks_by_day: { day: string; provider: string; clicks: number }[];
  ctr_by_page: { page: string; views: number; clicks: number }[];
  ctr_by_product: { product_id: string; name: string | null; views: number; clicks: number }[];
  revenue: { provider: string; orders: number; paid_orders: number; commission_pending: number; commission_paid: number; clicks: number }[];
  missing_images: { published: number; held: number; items: { external_id: string; name: string; status: string }[] };
  price_expiry: { pause_days: number; expired: number; within_3_days: number; within_7_days: number; oldest_price: string | null; first_expiry: string | null };
};
/** Admin performance: daily clicks per provider, CTR, provider-reported revenue and conversion, catalog health. */
export async function performanceReport(days = 30) {
  return (await rpc("dp_performance_report", { days, pause_days: OFFER_PAUSE_DAYS })) as PerformanceReport;
}
