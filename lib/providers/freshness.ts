// Provider catalog freshness: pure, no I/O (unit tested). KSP prices change only when the owner imports a KSP export
// (there is no API for us), so the catalog does not expire; it is stale. This only DESCRIBES the age so an alert can fire.
// It never changes a stored price or timestamp and never makes anything look fresher than it is.
export type FreshnessLevel = "ok" | "warn" | "critical" | "unknown";
export type ProviderFreshness = {
  provider: string; level: FreshnessLevel; newestPriceAt: string | null; ageDays: number | null;
  oldestPublishedPriceAt: string | null; oldestAgeDays: number | null; published: number; staleOffers: number; message: string;
};
export const FRESHNESS_WARN_DAYS = 7;
export const FRESHNESS_CRITICAL_DAYS = 14;
const DAY = 86_400_000;
const days = (iso: string | null, now: number) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? Math.max(0, Math.floor((now - t) / DAY)) : null;
};
export function providerFreshness(
  provider: string,
  h: { newest_price: string | null; oldest_published_price: string | null; published: number; stale: number },
  now = Date.now(), warn = FRESHNESS_WARN_DAYS, critical = FRESHNESS_CRITICAL_DAYS,
): ProviderFreshness {
  const ageDays = days(h.newest_price, now), oldestAgeDays = days(h.oldest_published_price, now);
  const level: FreshnessLevel = h.published <= 0 ? "unknown" : ageDays === null ? "unknown" : ageDays >= critical ? "critical" : ageDays >= warn ? "warn" : "ok";
  const message = level === "unknown" ? `${provider}: no price age to judge`
    : level === "ok" ? `${provider}: newest price update ${ageDays} d ago`
    : `${provider}: no price update for ${ageDays} d (${h.stale} of ${h.published} published offers older than ${warn} d); import a fresh export`;
  return { provider, level, newestPriceAt: h.newest_price, ageDays, oldestPublishedPriceAt: h.oldest_published_price, oldestAgeDays, published: h.published, staleOffers: h.stale, message };
}
