import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { rpc, storeConfigured } from "../catalog-store/server";
import { type AdminOffer, type Offer, OFFER_PRICE_MAX_AGE_HOURS } from "./offers";
import type { KspOfferInput, KspPriceUpdate, KspReportRow } from "./ksp/import";

const OFFERS_TAG = "dealpilot-provider-offers";

/** KSP is visible in Preview and locally; in production only after DEALPILOT_KSP_PUBLIC=true. */
export function kspPublic(env: Record<string, string | undefined> = process.env) {
  return env.VERCEL_ENV !== "production" || env.DEALPILOT_KSP_PUBLIC === "true";
}

const cachedPublic = unstable_cache(
  async () => (await rpc("dp_offers_public", { limit: 200, max_age_hours: OFFER_PRICE_MAX_AGE_HOURS })) as Offer[],
  ["dp-provider-offers-v1", process.env.DEALPILOT_CACHE_NAMESPACE ?? "default"],
  { revalidate: 300, tags: [OFFERS_TAG] },
);

/** Published offers for shoppers. Never throws: a database problem shows no offers, not an error. */
export async function getPublicOffers(): Promise<Offer[]> {
  if (!storeConfigured() || !kspPublic()) return [];
  try {
    const rows = await cachedPublic();
    return Array.isArray(rows) ? rows.filter((o) => o.provider === "ksp") : [];
  } catch {
    return [];
  }
}

export type OfferPage<T> = { items: T[]; total: number };
type OfferPageInput = { page?: number; limit?: number; q?: string; category?: string };
function pageArgs(input: OfferPageInput) {
  const limit = Math.max(1, Math.min(100, Math.trunc(input.limit ?? 48)));
  const page = Math.max(1, Math.min(10001, Math.trunc(input.page ?? 1)));
  return { limit, offset: (page - 1) * limit, q: input.q?.trim().slice(0, 100) ?? "", category: input.category?.trim().slice(0, 80) ?? "" };
}
const cachedPage = unstable_cache(
  async (args: ReturnType<typeof pageArgs>) =>
    (await rpc("dp_offers_public_page", { ...args, max_age_hours: OFFER_PRICE_MAX_AGE_HOURS })) as OfferPage<Offer>,
  ["dp-ksp-page-v1", process.env.DEALPILOT_CACHE_NAMESPACE ?? "default"],
  { revalidate: 300, tags: [OFFERS_TAG] },
);
export async function getPublicOfferPage(input: OfferPageInput = {}): Promise<OfferPage<Offer>> {
  if (!storeConfigured() || !kspPublic()) return { items: [], total: 0 };
  try {
    const page = await cachedPage(pageArgs(input));
    return Array.isArray(page?.items) ? { items: page.items.filter((o) => o.provider === "ksp"), total: Number(page.total) || 0 } : { items: [], total: 0 };
  } catch { return { items: [], total: 0 }; }
}
// A purchase link must resolve independently of the storefront's page, and not from a stale cache.
export async function getPublicOfferById(id: string): Promise<Offer | null> {
  if (!storeConfigured() || !kspPublic() || !/^\d{4,12}$/.test(id)) return null;
  try {
    const page = (await rpc("dp_offers_public_page", { external_id: id, limit: 1, max_age_hours: OFFER_PRICE_MAX_AGE_HOURS })) as OfferPage<Offer>;
    return page.items?.find((o) => o.provider === "ksp" && o.external_id === id) ?? null;
  } catch { return null; }
}
export async function adminOfferPage(input: OfferPageInput & { status?: string } = {}): Promise<OfferPage<AdminOffer>> {
  return (await rpc("dp_offers_admin_page", { ...pageArgs({ ...input, limit: input.limit ?? 100 }), status: input.status ?? "" })) as OfferPage<AdminOffer>;
}
export async function publishObservedPrice(ids: string[]) {
  const r = (await rpc("dp_offer_publish_observed_price_allowed", { provider: "ksp", ids })) as { changed: number; requested: number };
  revalidateTag(OFFERS_TAG, { expire: 0 });
  return r;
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
