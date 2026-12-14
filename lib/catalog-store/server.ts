import "server-only";
import { cache } from "react";
import { encodeCatalogCache, decodeCatalogCache } from "./cache-codec";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { revalidateTag, unstable_cache } from "next/cache";
import { unknownQuality } from "../aliexpress/quality";
import { safeUrl } from "../aliexpress/normalize";
import { categories } from "../dealpilot/categories";
import { identifyListedBrand } from "../dealpilot/brands";
import { isReviewedCompatibleListing } from "../preflight/accessory-fit";
import { cleanListingTitle, resolveCategory } from "../dealpilot/listing-rules";
import { queryAffiliateProductsPage, queryProductDetails } from "../aliexpress/affiliate";
import { newProfileState, rejectedProfiles } from "../aliexpress/detail-profiles";
import { runDiscovery, runLinkCheck, runPriceRefresh, type Rpc, type Trigger } from "./pipeline";
import { isCatalogPreview, isDemo, previewDatabaseUrl, PreviewReadOnlyError, READ_ONLY_RPCS } from "../preview-mode";
import { DEMO_MARK } from "../demo/seed";
import { checkAffiliateLink } from "../aliexpress/link-check";
import { createPacer } from "../aliexpress/pacer";
import { displayPrice, PRICE_MAX_AGE_HOURS } from "./price-view";
import type { CatalogItem, CatalogSnapshot } from "../aliexpress/catalog";
import { previewRpc } from "./preview-db";

// Dedicated DealPilot database (never the mortgage projects). Server-only
// service role; never exposed with a NEXT_PUBLIC_ prefix.
const url = () => process.env.DEALPILOT_SUPABASE_URL?.trim();
const key = () => process.env.DEALPILOT_SUPABASE_SERVICE_ROLE_KEY?.trim();

export function storeConfigured() {
  if (isDemo()) return true; // synthetic in-process data, no external service
  // Catalog preview reads through the read-only role only; a service-role key in that environment is a mistake: fail closed.
  if (isCatalogPreview()) return Boolean(previewDatabaseUrl()) && !key();
  const u = url();
  return Boolean(u && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(u) && key());
}

let client: SupabaseClient | null = null;
function db() {
  if (!storeConfigured()) throw new Error("STORE_NOT_CONFIGURED");
  client ??= createClient(url()!, key()!, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

/** One dp_* SQL function, one jsonb argument (same contract as the pglite tests). */
export const rpc: Rpc = async (fn, args) => {
  if (!/^dp_[a-z_]+$/.test(fn)) throw new Error("INVALID_RPC");
  if (isDemo()) {
    const { demoRpc } = await import("../demo/runtime");
    return demoRpc(fn, args);
  }
  if (isCatalogPreview()) {
    if (!READ_ONLY_RPCS.has(fn)) throw new PreviewReadOnlyError();
    if (!storeConfigured()) throw new Error("STORE_NOT_CONFIGURED");
    return previewRpc(fn, args);
  }
  const { data, error } = await db().rpc(fn, { p: args });
  // Never forward database messages to callers; keep a short, safe code.
  if (error) {
    // DP409 = another provider job is running (dp_start_run lock).
    if (error.code === "DP409") throw new Error("RUN_IN_PROGRESS");
    // Our own raise codes (e.g. FIT_SYNC_EMPTY) are safe to pass on; any other message is not.
    if (error.code === "P0001" && /^[A-Z][A-Z0-9_]{2,39}$/.test(String(error.message ?? ""))) throw new Error(String(error.message));
    throw new Error("DB_" + String(error.code ?? "ERROR").replace(/[^A-Za-z0-9]/g, "").slice(0, 20));
  }
  return data;
};

const intEnv = (name: string, fallback: number, min: number, max: number) => {
  const n = Number(process.env[name]);
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : fallback;
};
export const priceMaxAgeHours = () => intEnv("DEALPILOT_PRICE_MAX_AGE_HOURS", PRICE_MAX_AGE_HOURS, 1, 240);

type Row = {
  product_id: string; title: string; title_language: "he" | "source"; brand: string | null;
  supplier_brand: string | null; shop_name: string | null; category_slug: string; category_label: string;
  image: string; images: string[]; video_url?: string | null; product_url: string; affiliate_url: string; orders: number | null;
  positive_feedback: number | null; commission_rate: string | null; price: number | null; currency: string | null;
  price_field: CatalogItem["priceField"]; price_method: "search" | "detail" | "confirmed" | null; sku_id: string | null;
  price_observed_at: string | null; first_published_at: string | null; last_seen_at: string;
};

export function rowToItem(r: Row, now = new Date()): CatalogItem {
  const shown = displayPrice(r, now, priceMaxAgeHours());
  const brand = identifyListedBrand({ title: r.title, shopName: r.shop_name, supplierBrand: r.supplier_brand });
  const cat = resolveCategory(r.title, r.category_slug, brand?.category) ?? { slug: r.category_slug, label: r.category_label };
  return {
    id: r.product_id,
    title: cleanListingTitle(r.title),
    price: shown.price,
    currency: shown.currency,
    image: r.image,
    productUrl: r.product_url,
    affiliateUrl: r.affiliate_url,
    commissionRate: r.commission_rate,
    orders: r.orders,
    shipTo: null,
    requestedCountry: "IL",
    titleLanguage: r.title_language,
    images: Array.isArray(r.images) ? r.images : [],
    // Re-validated on read: only an https URL on an AliExpress video host reaches the page.
    video: safeUrl(r.video_url, "video"),
    shopName: r.shop_name,
    supplierBrand: r.supplier_brand,
    positiveFeedbackPercent: r.positive_feedback === null ? null : Number(r.positive_feedback),
    quality: unknownQuality(),
    priceField: shown.price ? r.price_field : null,
    priceFields: { skuId: r.sku_id } as CatalogItem["priceFields"],
    category: cat.label,
    categorySlug: cat.slug,
    priceStatus: shown.status,
    priceObservedAt: shown.observedAt,
    priceMethod: r.price_method,
  };
}

export const STORE_TAG = "dealpilot-store-catalog";
// A complete catalog exceeded Next/Vercel\'s 2 MB Data Cache item limit.
// Preserve every row/field; gzip the cached representation rather than trimming
// product galleries or re-querying Supabase on every page request.
// dp_catalog caps at 2000 rows (ordered by sales). 1200 silently dropped the lowest-selling
// published products once the catalog passed it (1,242 published on 2026-12-02); the gzip
// payload for 2000 rows stays well under the cache item limit.
export const STORE_CATALOG_LIMIT = 2000;
const cachedRows = unstable_cache(
  async () => encodeCatalogCache((await rpc("dp_catalog", { limit: STORE_CATALOG_LIMIT })) as Row[]),
  ["dp-store-catalog-gzip-v3", process.env.DEALPILOT_CACHE_NAMESPACE ?? "default"],
  { revalidate: 300, tags: [STORE_TAG] },
);

/** Published catalog from the database (cached 5 minutes, invalidated after each job). */
export const getStoredSnapshot = cache(async (): Promise<CatalogSnapshot> => {
  const rows = decodeCatalogCache<Row[]>(await cachedRows());
  // Rules tightened after a row was published still apply: a row whose brand
  // no longer verifies (e.g. a multi-brand parts store) is not listed.
  const items = rows.map((r) => rowToItem(r)).filter((i) => identifyListedBrand(i) !== null || (isDemo() && i.title.startsWith(DEMO_MARK)) || isReviewedCompatibleListing(i.id, i.title, i.priceFields?.skuId));
  const seen = rows.map((r) => r.last_seen_at).sort();
  // Reaching the cap means some published products were not returned: say so instead of hiding them.
  const truncated = rows.length >= STORE_CATALOG_LIMIT;
  if (truncated) console.warn(JSON.stringify({ code: "CATALOG_LIMIT_REACHED", limit: STORE_CATALOG_LIMIT }));
  return { items, fetchedAt: seen[0] ?? null, available: true, partial: truncated, qualityFiltered: false, source: "store" };
});

type HistoryRow = { observed_at: string; method: "search" | "detail"; price: number; currency: string; price_field: string | null; sku_id: string | null };
// Cached per product under the store tag (invalidated after every job), so page
// views and crawlers do not each run a database query.
const cachedHistory = unstable_cache(
  async (productId: string) => (await rpc("dp_price_history", { product_id: productId, limit: 90 })) as HistoryRow[],
  ["dp-price-history-v1", process.env.DEALPILOT_CACHE_NAMESPACE ?? "default"],
  { revalidate: 3600, tags: [STORE_TAG] },
);

export async function storedPriceHistory(productId: string): Promise<HistoryRow[]> {
  if (!storeConfigured() || !/^\d{4,24}$/.test(productId)) return [];
  try {
    return await cachedHistory(productId);
  } catch {
    return [];
  }
}

/**
 * The scheduled job: discovery then price refresh, both bounded by provider
 * call budgets and a wall-clock deadline below the function's maxDuration.
 */
export type CatalogJob = "discover" | "prices" | "links" | "all";
export const isCatalogJob = (v: unknown): v is CatalogJob => v === "discover" || v === "prices" || v === "links" || v === "all";

// Link checks follow redirects only (never load the product page), spaced apart.
const linkPace = createPacer(800);
async function fetchHop(url: string): Promise<{ status: number; location: string | null; body: string | null }> {
  const res = await linkPace(() =>
    fetch(url, {
      method: "GET",
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": "Mozilla/5.0 (DealPilot link check)", "Accept-Language": "he-IL,he;q=0.9" },
    }),
  );
  let body: string | null = null;
  if (res.status === 200 && res.body) {
    // Only the first 64 KB: enough for a meta-refresh or script redirect.
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < 65536) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      size += value.length;
    }
    await reader.cancel().catch(() => undefined);
    body = new TextDecoder().decode(Buffer.concat(chunks.map((c) => Buffer.from(c))));
  } else {
    await res.body?.cancel().catch(() => undefined);
  }
  return { status: res.status, location: res.headers.get("location"), body };
}

/** Link verification job (separate from imports and price checks). */
export async function runLinkJob(trigger: Trigger, deadlineMs = 50_000) {
  const result = await runLinkCheck({
    rpc,
    trigger,
    // 25 checks took ~20 s live (2026-11-23); 40 stays inside the 50 s deadline, which also stops the loop.
    maxChecks: intEnv("DEALPILOT_LINK_CHECKS", 40, 0, 50),
    deadlineMs,
    check: (link, id) => checkAffiliateLink(link, id, fetchHop),
  });
  revalidateTag(STORE_TAG, { expire: 0 });
  return result;
}

export async function linkSummary() {
  return rpc("dp_link_summary", {}) as Promise<{
    published: number; checked: number; ok: number; broken: number; with_aff_params: number;
    unpublished_by_link: number; last_checked_at: string | null;
  }>;
}

/**
 * Scheduled jobs. Discovery (search calls) and price refresh (product-ID
 * calls) run separately — each has its own cron and its own call budget — so
 * a price check never spends calls on searching. "all" runs both in order.
 * The database refuses to start a job while another is running (RUN_IN_PROGRESS).
 */
export async function runCatalogJobs(trigger: Trigger, options: { deadlineMs?: number; job?: CatalogJob } = {}) {
  const job = options.job ?? "all";
  if (job === "links") return { job, discovery: null, prices: null, links: await runLinkJob(trigger, options.deadlineMs) };
  const deadline = options.deadlineMs ?? 50_000;
  const started = Date.now();
  const discoverCalls = intEnv("DEALPILOT_IMPORT_MAX_CALLS", 40, 0, 400);
  const priceCalls = intEnv("DEALPILOT_PRICE_MAX_CALLS", 25, 0, 400);
  // Per-process flood guard only; the database lock and the provider limits are authoritative.
  const guard = { key: "aliexpress-import-job", limit: discoverCalls + priceCalls + 10, periodMs: 3600_000 };
  const discovery =
    job === "prices"
      ? null
      : await runDiscovery({
          rpc,
          categories,
          trigger,
          maxCalls: discoverCalls,
          deadlineMs: job === "all" ? Math.floor(deadline * 0.5) : deadline,
          fetchPage: (term, pageNo, pageSize) => queryAffiliateProductsPage({ keywords: term, pageNo, pageSize, guard }),
        });
  let prices = null;
  if (job !== "discover") {
    // Skip parameter profiles AliExpress rejected in the last 30 days.
    let rejected: string[] = [];
    try {
      rejected = ((await rpc("dp_last_detail_profile", {})) as { rejected?: string[] }).rejected ?? [];
    } catch {
      rejected = [];
    }
    const profileState = newProfileState(rejected);
    prices = await runPriceRefresh({
      rpc,
      trigger,
      maxCalls: priceCalls,
      minAgeHours: intEnv("DEALPILOT_PRICE_MIN_AGE_HOURS", 2, 1, 48),
      deadlineMs: Math.max(0, deadline - (Date.now() - started)),
      fetchDetails: (ids, callsLeft) => queryProductDetails(ids, guard, profileState, callsLeft),
    });
    // Persist which profiles were rejected, so later runs do not pay for them again.
    const newlyRejected = rejectedProfiles(profileState);
    if (newlyRejected.length)
      await rpc("dp_log_events", {
        run_id: prices.runId,
        events: newlyRejected.map((name) => ({ level: "info", code: "DETAIL_PROFILE_REJECTED", detail: name })),
      }).catch(() => undefined);
  }
  revalidateTag(STORE_TAG, { expire: 0 });
  return { job, discovery, prices, links: null };
}

export async function setUnpublished(productId: string, unpublished: boolean) {
  await rpc("dp_set_unpublished", { product_id: productId, unpublished });
  revalidateTag(STORE_TAG, { expire: 0 });
}

export async function purchasePlacementClicks() {
  if (!storeConfigured()) return null;
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  return Promise.all(["plan", "mission", "chargers", "watch", "70mai-guide", "check", "promotions"].map(async (placement) => {
    const { count, error } = await db().from("dp_click_events")
      .select("id", { count: "exact", head: true })
      .eq("page", "/go/" + placement).eq("is_test", false).gte("created_at", since);
    return { placement, count: error ? null : count };
  }));
}

export async function recordStoredClick(productId: string, source: string, page: string | null) {
  if (!storeConfigured()) return false;
  try {
    await rpc("dp_record_click", { product_id: productId, source, page });
    return true;
  } catch {
    return false;
  }
}

export async function dashboard() {
  return rpc("dp_dashboard", { price_max_age_hours: priceMaxAgeHours() }) as Promise<Dashboard>;
}

export type RunRow = {
  id: number; kind: "discover" | "price_refresh"; trigger: string; status: string; started_at: string;
  finished_at: string | null; stats: Record<string, unknown>; error_codes: Record<string, number>;
};
export type Dashboard = {
  totals: {
    all: number; published: number; rejected: number; unpublished: number; published_today: number;
    published_without_current_price: number; published_detail_checked: number;
  };
  reject_reasons: Record<string, number>;
  runs: RunRow[];
  events: { at: string; level: string; code: string; term: string | null; product_id: string | null; detail: string | null; run_id: number | null }[];
  price_gaps: {
    product_id: string; title: string; search_price: number; search_currency: string; search_sku: string | null;
    search_at: string; detail_price: number; detail_currency: string; detail_sku: string | null; detail_at: string;
    price_field: string | null; gap_pct: number | null; search_fields: Record<string, string | null>; detail_fields: Record<string, string | null>;
  }[];
  clicks_30d: { total: number; by_source: Record<string, number>; top_products: { product_id: string; clicks: number }[] };
};
