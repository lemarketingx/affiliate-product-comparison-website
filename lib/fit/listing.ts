// Pure: turns candidate rows + admin decisions into FIT listings, and answers
// "what fits this exact model?" with sorting and filters. No I/O.
import { displayPrice } from "../catalog-store/price-view.ts";
import { cleanListingTitle } from "../dealpilot/listing-rules.ts";
import { classify, type Decision, type MatchLevel, type ModelMatch, type Refuted } from "./match.ts";
import { ACCESSORY_KINDS, FIT_MODELS, modelKey, relationsFor, type KindSlug } from "./reference.ts";

export type CandidateProduct = {
  product_id: string; title: string; image: string | null; affiliate_url: string | null; orders: number | null;
  price: number | string | null; currency: string | null; price_observed_at: string | null; sku_id?: string | null;
  status: string; reject_reasons: string[] | null; shop_name?: string | null;
};
export type CandidateOffer = {
  external_id: string; name: string; brand: string | null; price: number | string; currency: string | null;
  affiliate_url: string | null; image_url: string | null; observed_at: string | null;
};
export type Store = "aliexpress" | "ksp";
export type FitListing = {
  store: Store; id: string; title: string; image: string | null;
  price: number | null; currency: string | null; priceStatus: "current" | "stale" | "unknown"; observedAt: string | null;
  orders: number | null; kinds: KindSlug[]; origin: "original" | "compatible" | "unknown";
  matches: ModelMatch[]; unresolved: string[]; refuted: Refuted[]; brands: string[]; accessory: boolean;
  /** Stored affiliate URL; used only by /go after host checks, never rendered. */
  affiliateUrl: string | null;
};
export const STORE_LABEL: Record<Store, string> = { aliexpress: "AliExpress", ksp: "KSP" };
/** Owner decision 2026-12-06: FIT accepts >= 100 reported orders (the general catalog stays at 500). */
export const FIT_MIN_ORDERS = 100;
/** A model page is published (and indexed) only with at least this many fitting products. */
export const SEO_MIN_PRODUCTS = 3;

/** A classified listing before the price policy is applied (cacheable: it does not depend on the time). */
export type ClassifiedListing = Omit<FitListing, "price" | "currency" | "priceStatus" | "observedAt"> & {
  raw: { price: string | null; currency: string | null; observedAt: string | null };
};

/** The expensive part (title matching), done once per data refresh. Non-accessories are dropped. */
export function classifyListings(products: CandidateProduct[], offers: CandidateOffer[], decisions: Decision[]): ClassifiedListing[] {
  const out: ClassifiedListing[] = [];
  for (const p of products) {
    const c = classify({ id: p.product_id, title: p.title, status: p.status, rejectReasons: p.reject_reasons }, decisions);
    if (!c.accessory && !c.matches.length) continue;
    out.push({
      store: "aliexpress", id: p.product_id, title: cleanListingTitle(p.title), image: p.image,
      orders: p.orders, kinds: c.kinds, origin: c.origin, matches: c.accessory ? c.matches : [], unresolved: c.unresolved, refuted: c.refuted, brands: c.brands,
      accessory: c.accessory, affiliateUrl: p.affiliate_url,
      raw: { price: p.price === null ? null : String(p.price), currency: p.currency, observedAt: p.price_observed_at },
    });
  }
  for (const o of offers) {
    const c = classify({ id: o.external_id, title: o.name }, decisions);
    if (!c.accessory && !c.matches.length) continue;
    out.push({
      store: "ksp", id: o.external_id, title: o.name, image: o.image_url,
      orders: null, kinds: c.kinds, origin: c.origin, matches: c.accessory ? c.matches : [], unresolved: c.unresolved, refuted: c.refuted, brands: c.brands,
      accessory: c.accessory, affiliateUrl: o.affiliate_url,
      raw: { price: String(o.price), currency: "ILS", observedAt: o.observed_at },
    });
  }
  return out;
}

/** The price policy, applied per request (cheap): AliExpress prices older than maxAgeHours are withheld;
 *  the stored KSP price is always shown with its update time, never as "verified". */
export function priceListings(items: ClassifiedListing[], now = new Date(), maxAgeHours = 30): FitListing[] {
  return items.map(({ raw, ...l }) => {
    if (l.store === "ksp") {
      const price = Number(raw.price);
      return { ...l, price: Number.isFinite(price) && price > 0 ? price : null, currency: "ILS", priceStatus: "current" as const, observedAt: raw.observedAt };
    }
    const shown = displayPrice({ price: raw.price, currency: raw.currency, price_observed_at: raw.observedAt }, now, maxAgeHours);
    return { ...l, price: shown.price === null ? null : Number(shown.price), currency: shown.currency, priceStatus: shown.status, observedAt: shown.observedAt };
  });
}

export function buildListings(products: CandidateProduct[], offers: CandidateOffer[], decisions: Decision[], now = new Date(), maxAgeHours = 30): FitListing[] {
  return priceListings(classifyListings(products, offers, decisions), now, maxAgeHours);
}

export type FitSort = "match" | "price_asc" | "price_desc";
export type FitResult = { listing: FitListing; match: ModelMatch };
const LEVEL_RANK: Record<MatchLevel, number> = { verified: 0, possible: 1, unknown: 2 };

/** Listings that fit one exact model. A listing naming many models ranks below a specific one. */
export function resultsFor(listings: FitListing[], model: string, o: { kind?: KindSlug | null; store?: Store | null; sort?: FitSort } = {}): FitResult[] {
  const rows: FitResult[] = [];
  for (const l of listings) {
    const match = l.matches.find((m) => m.model === model);
    if (!match) continue;
    if (o.kind && !l.kinds.includes(o.kind)) continue;
    if (o.store && l.store !== o.store) continue;
    rows.push({ listing: l, match });
  }
  const price = (r: FitResult) => r.listing.price ?? Number.POSITIVE_INFINITY;
  const byMatch = (a: FitResult, b: FitResult) =>
    LEVEL_RANK[a.match.level] - LEVEL_RANK[b.match.level]
    || (b.listing.price === null ? -1 : 0) - (a.listing.price === null ? -1 : 0) || a.listing.matches.length - b.listing.matches.length || (b.listing.orders ?? 0) - (a.listing.orders ?? 0) || a.listing.id.localeCompare(b.listing.id);
  if (o.sort === "price_asc") rows.sort((a, b) => price(a) - price(b) || byMatch(a, b));
  else if (o.sort === "price_desc") rows.sort((a, b) => (b.listing.price ?? -1) - (a.listing.price ?? -1) || byMatch(a, b));
  else rows.sort(byMatch);
  return rows;
}

export type Coverage = { model: string; total: number; verified: number; possible: number; kinds: Partial<Record<KindSlug, number>>; stores: Partial<Record<Store, number>> };
export function coverage(listings: FitListing[]): Map<string, Coverage> {
  const map = new Map<string, Coverage>(FIT_MODELS.map((m) => [modelKey(m), { model: modelKey(m), total: 0, verified: 0, possible: 0, kinds: {}, stores: {} }]));
  for (const l of listings) for (const m of l.matches) {
    const c = map.get(m.model);
    if (!c) continue;
    c.total++;
    c[m.level]++;
    for (const k of l.kinds) c.kinds[k] = (c.kinds[k] ?? 0) + 1;
    c.stores[l.store] = (c.stores[l.store] ?? 0) + 1;
  }
  return map;
}
/**
 * Pages worth indexing (no thin or duplicate pages): a model page with >= SEO_MIN_PRODUCTS products; an accessory-kind
 * page of a model only with >= SEO_MIN_PRODUCTS listings of that kind itself (a maintenance kit counts for the kit page
 * only, not for every part it contains) and a product set that differs from the model page and from the kind pages
 * before it, or from the same kind page of an earlier model. Keys: "brand/model" and "brand/model|kind".
 */
export function seoIndex(listings: FitListing[]): Set<string> {
  const out = new Set<string>();
  const kindSeen = new Set<string>(); // the same kind page under two models (identical listings) is indexed once
  const pageSeen = new Set<string>(); // two models whose pages show the same products AND the same official parts
  for (const m of FIT_MODELS) {
    const key = modelKey(m);
    const mine = listings.filter((l) => l.matches.some((x) => x.model === key));
    if (mine.length < SEO_MIN_PRODUCTS) continue;
    // A model page is its own page when its products or its manufacturer's parts list differ from an indexed
    // one; otherwise it stays reachable for shoppers but is not indexed (the first model in reference order is).
    const refs = relationsFor(m.brand, m.slug).map((r) => r.id).sort().join(",");
    const page = mine.map((l) => l.id).sort().join(",") + "|" + refs;
    if (pageSeen.has(page)) continue;
    pageSeen.add(page);
    out.add(key);
    const seen = new Set([mine.map((l) => l.id).sort().join(",")]);
    for (const k of ACCESSORY_KINDS) {
      const shown = mine.filter((l) => l.kinds.includes(k.slug));
      const own = shown.filter((l) => k.slug === "maintenance_kit" || !l.kinds.includes("maintenance_kit"));
      const sig = shown.map((l) => l.id).sort().join(",");
      if (own.length < SEO_MIN_PRODUCTS || seen.has(sig) || kindSeen.has(k.slug + ":" + sig)) continue;
      seen.add(sig);
      kindSeen.add(k.slug + ":" + sig);
      out.add(key + "|" + k.slug);
    }
  }
  return out;
}
export const kindsOrdered = (c: Coverage) => ACCESSORY_KINDS.filter((k) => (c.kinds[k.slug] ?? 0) > 0);

/** Rows for dp_fit_sync: every match FIT can show. */
export const syncRows = (listings: FitListing[]) =>
  listings.filter((l) => l.store === "aliexpress").flatMap((l) => l.matches.map((m) => ({
    product_id: l.id, model: m.model, level: m.level, method: m.method, kinds: l.kinds,
    evidence: m.evidence, source_url: m.source ?? null, checked_at: m.checkedAt ?? null,
  })));
