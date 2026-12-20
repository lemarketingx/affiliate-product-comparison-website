import "server-only";
import { cache } from "react";
import { revalidateTag, unstable_cache } from "next/cache";
import { priceMaxAgeHours, rpc, STORE_TAG, storeConfigured } from "../catalog-store/server";
import type { Decision } from "./match";
import { classifyListings, FIT_MIN_ORDERS, priceListings, syncRows, type CandidateOffer, type CandidateProduct, type ClassifiedListing, type FitListing } from "./listing";
import { isKind, modelByKey } from "./reference";
import { decisionsFromRecords, recordToArgs, type VerificationRow } from "./verification-store";
import { validateRecord, type VerificationRecord } from "./verification-record";

const NS = process.env.DEALPILOT_CACHE_NAMESPACE ?? "default";
export const FIT_TAG = "dealpilot-fit";
const pauseDays = () => {
  const n = Number(process.env.DEALPILOT_OFFER_PAUSE_DAYS);
  return Number.isSafeInteger(n) && n >= 1 && n <= 60 ? n : 14;
};

type Snapshot = { items: ClassifiedListing[]; candidates: number; decisions: Decision[]; at: string };
// One cached snapshot for every FIT page: read from the database AND classified once per refresh (every 10 min,
// after catalog jobs and after admin decisions), so a page view only applies the price policy (about 1 ms).
// Only accessory listings are kept, with the fields FIT shows (about 150 KB instead of 1.1 MB).
async function loadSnapshot(): Promise<Snapshot> {
  const [cand, decisions] = await Promise.all([
    rpc("dp_fit_candidates", { min_orders: FIT_MIN_ORDERS, pause_days: pauseDays() }) as Promise<{ products: CandidateProduct[]; offers: CandidateOffer[] }>,
    rpc("dp_fit_decisions_list", {}) as Promise<Decision[]>,
  ]);
  const products = cand.products ?? [], offers = cand.offers ?? [];
  // Verified listing records (dp_fit_verifications) act as approvals. If the table or its functions are absent, FIT is unchanged.
  const records = await listVerifications().catch(() => [] as VerificationRow[]);
  const all = [...(decisions ?? []), ...decisionsFromRecords(records, decisions ?? [])];
  return { items: classifyListings(products, offers, all), candidates: products.length + offers.length, decisions: decisions ?? [], at: new Date().toISOString() };
}
const cachedSnapshot = unstable_cache(loadSnapshot, ["dp-fit-snapshot-v5", NS], { revalidate: 600, tags: [STORE_TAG, FIT_TAG] });

export type FitData = { available: boolean; listings: FitListing[]; decisions: Decision[]; at: string | null; candidates: number };
/** Every FIT listing with its matches, priced or not (admin, /go); per request. Never throws. */
export const getFitAdminData = cache(async (): Promise<FitData> => {
  if (!storeConfigured()) return { available: false, listings: [], decisions: [], at: null, candidates: 0 };
  try {
    const snap = await cachedSnapshot();
    return { available: true, listings: priceListings(snap.items, new Date(), priceMaxAgeHours()), decisions: snap.decisions, at: snap.at, candidates: snap.candidates };
  } catch {
    return { available: false, listings: [], decisions: [], at: null, candidates: 0 };
  }
});

/** What shoppers see (owner decision 2026-12-06): only listings with a current price. A listing whose price is
 * older than the policy window is hidden, not shown without a price; it stays in the price queue and returns. */
export const getFitData = cache(async (): Promise<FitData> => {
  const all = await getFitAdminData();
  return { ...all, listings: all.listings.filter((l) => l.price !== null) };
});

/** An AliExpress product FIT shows (has a match); used by /go so FIT-only parts have a purchase link. */
export async function fitListingForRedirect(id: string): Promise<FitListing | null> {
  const data = await getFitAdminData();
  return data.listings.find((l) => l.store === "aliexpress" && l.id === id && l.matches.length > 0) ?? null;
}

/** Stores the current matches (price queue and reports). Called after catalog jobs and admin decisions.
 *  The database refuses an empty or malformed set, and (unless allowShrink: an admin's explicit "sync now")
 *  a set under half of the stored one, so a failed or partial read never wipes FIT. */
export async function syncFitMatches(opts: { allowShrink?: boolean } = {}): Promise<{ ok: boolean; matches?: number; code?: string }> {
  if (!storeConfigured()) return { ok: false, code: "STORE_NOT_CONFIGURED" };
  try {
    revalidateTag(FIT_TAG, { expire: 0 });
    const snap = await loadSnapshot();
    const r = (await rpc("dp_fit_sync", { matches: syncRows(priceListings(snap.items)), allow_shrink: opts.allowShrink === true })) as { matches: number };
    return { ok: true, matches: r.matches };
  } catch (e) {
    return { ok: false, code: e instanceof Error && /^[A-Z0-9_]{3,60}$/.test(e.message) ? e.message : "FIT_SYNC_FAILED" };
  }
}

export type FitEvent = { event: "view" | "search" | "no_results" | "missing_model"; model?: string; kind?: string; query?: string };
/** Validates against the reference lists; free text only for "missing model", letters and digits only. */
export function cleanEvent(e: Partial<FitEvent>): FitEvent | null {
  if (!e || !["view", "search", "no_results", "missing_model"].includes(e.event ?? "")) return null;
  const model = e.model && modelByKey(e.model) ? e.model : "";
  const kind = e.kind && isKind(e.kind) ? e.kind : "";
  if ((e.event === "search" || e.event === "no_results") && !model) return null;
  const query = e.event === "missing_model" ? String(e.query ?? "").toLowerCase().replace(/[^a-z0-9א-ת+ ]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40) : "";
  if (e.event === "missing_model" && query.length < 2) return null;
  return { event: e.event as FitEvent["event"], model, kind, query };
}
export async function trackFit(e: FitEvent) {
  if (!storeConfigured()) return false;
  try { await rpc("dp_fit_track", e); return true; } catch { return false; }
}

export type FitStats = {
  totals: Partial<Record<FitEvent["event"], number>>; clicks: number;
  by_model: { model: string; searches: number | null; no_results: number | null; clicks: number }[];
  no_results: { model: string; kind: string; n: number }[];
  missing_models: { query: string; n: number }[];
  clicks_by_model_kind: { model: string; kind: string; n: number }[];
};
export const fitStats = (days = 30) => rpc("dp_fit_stats", { days }) as Promise<FitStats>;

export async function decideFit(d: { product_id: string; model: string; decision: "approve" | "reject" | "clear"; kinds?: string[]; origin?: string | null; note?: string | null }) {
  await rpc("dp_fit_decide", d);
  return syncFitMatches();
}

/** Verification records for the admin page and the FIT snapshot. Rejects when the functions are not installed (callers catch). */
export const listVerifications = (model?: string) => rpc("dp_fit_verification_list", model ? { model, limit: 1000 } : { limit: 1000 }) as Promise<VerificationRow[]>;

export async function saveVerification(rec: VerificationRecord, id?: number) {
  const errors = validateRecord(rec);
  if (errors.length) throw new Error("INVALID_RECORD:" + errors.join(","));
  await rpc("dp_fit_verification_save", recordToArgs(rec, id));
  return syncFitMatches();
}
export async function deleteVerification(id: number) {
  await rpc("dp_fit_verification_delete", { id: String(id) });
  return syncFitMatches();
}
