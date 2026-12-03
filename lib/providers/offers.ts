// Provider-neutral offer model and the conservative price policy for manually verified offers.
// Pure (unit tested). AliExpress keeps its own catalog model; this covers providers whose
// offers are curated rather than discovered (KSP today).

export type ProviderId = "ksp";
export const PROVIDERS: Record<ProviderId, { name: string; market: "il" | "abroad"; label: string }> = {
  ksp: { name: "KSP", market: "il", label: "קנייה בישראל" },
};

/** One provider's offer for one product, as stored. Commission fields are admin-only. */
export type Offer = {
  provider: ProviderId;
  external_id: string;
  sku: string | null;
  name: string;
  brand: string | null;
  model: string | null;
  category: string | null;
  price: number | string | null;
  list_price: number | string | null;
  currency: "ILS";
  affiliate_url: string;
  image_url: string | null;
  description: string | null;
  observed_at: string | null;
  verified_at: string | null;
  published_at?: string | null;
  observed_price_allowed?: boolean;
};
export type AdminOffer = Offer & {
  commission_percent: number | string | null;
  commission_amount: number | string | null;
  status: "draft" | "published" | "disabled";
  data_source: string;
  updated_at: string;
};

/** Owner decision 2026-12-03: an offer's price is never withheld. It is shown with the time it was
 * last updated (verified_at, else observed_at), marked "may have changed" after WARN hours or when the
 * date is unknown, and the card always says the final price is at the retailer's checkout.
 * MAX_AGE is kept only for the admin "verification expired" counter. */
export const OFFER_PRICE_MAX_AGE_HOURS = (() => {
  const n = Number(process.env.DEALPILOT_OFFER_PRICE_MAX_AGE_HOURS);
  return Number.isFinite(n) && n >= 6 && n <= 24 * 14 ? n : 72;
})();
export const OFFER_PRICE_WARN_AGE_HOURS = 24;

export type OfferPriceView = {
  /** "current": checked within WARN hours; "listed": shown, but older or never re-checked. */
  status: "current" | "listed" | "none";
  price: number | null;
  listPrice: number | null;
  discountPercent: number | null;
  checkedAt: string | null;
  mayHaveChanged: boolean;
};

const num = (v: number | string | null) => (v === null || v === "" ? null : Number(v));
const validDate = (iso: string | null | undefined) => (iso && !Number.isNaN(new Date(iso).getTime()) ? iso : null);

/** The provider's stored price with its update time; a discount only when the provider's previous
 * price is really higher. Never invents a price: no stored price means no price. */
export function offerPriceView(o: Pick<Offer, "price" | "list_price" | "verified_at"> & { observed_at?: string | null }, now = new Date()): OfferPriceView {
  const price = num(o.price);
  if (price === null || !(price > 0))
    return { status: "none", price: null, listPrice: null, discountPercent: null, checkedAt: null, mayHaveChanged: false };
  const checkedAt = validDate(o.verified_at) ?? validDate(o.observed_at);
  const ageH = checkedAt ? (now.getTime() - new Date(checkedAt).getTime()) / 3_600_000 : Infinity;
  const fresh = Boolean(validDate(o.verified_at)) && ageH <= OFFER_PRICE_WARN_AGE_HOURS && ageH >= -1;
  const list = num(o.list_price);
  const listPrice = list !== null && list > price ? list : null;
  const discountPercent = listPrice ? Math.round((1 - price / listPrice) * 100) : null;
  return {
    status: fresh ? "current" : "listed",
    price,
    listPrice: discountPercent && discountPercent >= 1 ? listPrice : null,
    discountPercent: discountPercent && discountPercent >= 1 ? discountPercent : null,
    checkedAt,
    mayHaveChanged: !fresh,
  };
}

export const KSP_AFFILIATE_ID = "22461";

/** Outbound link for an offer: the stored link only when it is exactly the provider's affiliate link
 * for this affiliate id and this very product. Anything else (other host, other UIN, other affiliate,
 * extra path, query, credentials or port) is refused. */
export function safeOfferUrl(o: Pick<Offer, "provider" | "affiliate_url" | "external_id">, affiliateId = KSP_AFFILIATE_ID): string | null {
  if (o.provider !== "ksp" || !/^\d{4,12}$/.test(o.external_id)) return null;
  try {
    const u = new URL(o.affiliate_url);
    const m = u.pathname.match(/^\/appkey\/(\d+)\/item\/(\d{4,12})\/?$/);
    if (u.protocol !== "https:" || !/^(www\.)?ksp\.co\.il$/.test(u.hostname) || u.username || u.password || u.port || u.search || u.hash) return null;
    if (!m || m[1] !== affiliateId || m[2] !== o.external_id) return null;
    return `https://ksp.co.il/appkey/${affiliateId}/item/${o.external_id}`;
  } catch {
    return null;
  }
}

/** Separately approved price observed in the affiliate panel; never equated with verification. */
export function observedOfferPrice(o: Offer, now = new Date()): number | null {
  if (!o.observed_price_allowed || !o.observed_at) return null;
  const age = (now.getTime() - new Date(o.observed_at).getTime()) / 3600000;
  const price = Number(o.price);
  return Number.isFinite(age) && age >= -1 && age <= 30 && Number.isFinite(price) && price > 0 ? price : null;
}
