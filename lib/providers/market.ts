// Where a shopper buys: in Israel (local stores) or abroad (international marketplaces).
// One vocabulary for every provider, so a new provider only declares its market.
// Pure; used by cards, navigation and listings.

export type Market = "il" | "abroad";
export type MarketFilter = "all" | Market;

export const MARKETS: Record<Market, { label: string; short: string; nav: string }> = {
  il: { label: "קנייה בישראל", short: "בישראל", nav: "קונים בישראל" },
  abroad: { label: "קנייה מחו״ל", short: "מחו״ל", nav: "קונים מחו״ל" },
};

/** Providers and their market. AliExpress is the catalog provider; offers providers live in offers.ts. */
export const PROVIDER_MARKET: Record<string, { name: string; market: Market }> = {
  aliexpress: { name: "AliExpress", market: "abroad" },
  ksp: { name: "KSP", market: "il" },
};

export function parseMarket(raw: unknown): MarketFilter {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v === "il" || v === "abroad" ? v : "all";
}

export function marketHref(base: string, market: MarketFilter, keep: Record<string, string | number | undefined> = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(keep)) if (v !== undefined && v !== "" && k !== "market" && k !== "page") sp.set(k, String(v));
  if (market !== "all") sp.set("market", market);
  const qs = sp.toString();
  return base + (qs ? "?" + qs : "");
}

type OfferLike = { name: string; brand: string | null; model: string | null; category: string | null; price: number | string | null };
const norm = (s: string) => s.toLocaleLowerCase("he").replace(/[֑-ׇ]/g, "").replace(/[״׳"'`]/g, "").replace(/\s+/g, " ").trim();

/** Same search semantics as the catalog: every word must appear (name, brand, model, category). */
export function filterOffers<T extends OfferLike>(offers: readonly T[], p: { q?: string; brandName?: string | null; min?: number; max?: number; shownPrice?: (o: T) => number | null }): T[] {
  const words = norm(p.q ?? "").split(" ").filter(Boolean);
  const ranged = p.min !== undefined || p.max !== undefined;
  return offers.filter((o) => {
    const hay = norm([o.name, o.brand, o.model, o.category].filter(Boolean).join(" "));
    if (!words.every((w) => hay.includes(w))) return false;
    if (p.brandName && norm(o.brand ?? "") !== norm(p.brandName)) return false;
    if (ranged) {
      const price = p.shownPrice ? p.shownPrice(o) : o.price === null ? null : Number(o.price);
      if (price === null || !Number.isFinite(price)) return false;
      if (p.min !== undefined && price < p.min) return false;
      if (p.max !== undefined && price > p.max) return false;
    }
    return true;
  });
}
