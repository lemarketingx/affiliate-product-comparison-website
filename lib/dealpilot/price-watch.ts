export const WATCH_LIMIT = 20;
export const WATCH_STORAGE_KEY = "dealpilot-price-watch-v1";
export const PRODUCT_ID = /^\d{4,24}$/;
export const VARIANT_KEY = /^[a-f0-9]{24}$/;

export type PriceObservation = { id: string; variant: string; cents: number; observedAt: string };
export type PriceWatch = { id: string; variant: string; target: number; title: string };

export function priceCents(value: string | null): number | null {
  if (value === null || !/^\d{1,7}(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction = ""] = value.trim().split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return cents > 0 && cents <= 100_000_000 ? cents : null;
}

export function parseWatches(raw: string | null): PriceWatch[] {
  try {
    const data: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(data)) return [];
    const unique = new Map<string, PriceWatch>();
    for (const row of data.slice(0, WATCH_LIMIT)) {
      if (
        row && typeof row.id === "string" && PRODUCT_ID.test(row.id) &&
        typeof row.variant === "string" && VARIANT_KEY.test(row.variant) &&
        Number.isSafeInteger(row.target) && row.target > 0 && row.target <= 100_000_000 &&
        typeof row.title === "string"
      ) unique.set(row.id, { id: row.id, variant: row.variant, target: row.target, title: row.title.slice(0, 150) });
    }
    return [...unique.values()];
  } catch {
    return [];
  }
}

export function watchState(watch: PriceWatch, observed: PriceObservation | undefined) {
  if (!observed || observed.id !== watch.id) return "unavailable";
  if (watch.variant !== observed.variant) return "variant_changed";
  return observed.cents <= watch.target ? "reached" : "waiting";
}

export function watchFeedPath(watch: PriceWatch): string {
  return "/api/price-watch/feed?" + new URLSearchParams({
    product: watch.id, variant: watch.variant, target: (watch.target / 100).toFixed(2),
  }).toString();
}
