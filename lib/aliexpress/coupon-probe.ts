import "server-only";
import { unstable_cache } from "next/cache";
import { AffiliateError, callAffiliateMethod, configured } from "./affiliate";
import { countProductPromotions, unwrapResult } from "./promo-parse";

const method = "aliexpress.affiliate.promotion.info.get";
const guard = { key: "aliexpress-coupon-probe", limit: 9, periodMs: 3600000 };

async function probe(productIds: string[]) {
  const results = [];
  for (const [country, currency, language] of [["IL", "ILS", "HE"], ["IL", "USD", "EN"], ["US", "USD", "EN"]]) {
    const profile = `${country}/${currency}/${language}`;
    try {
      const response = await callAffiliateMethod(method, {
        product_id: productIds.join(","), ship_to_country: country, currency, target_language: language,
      }, guard);
      const result = unwrapResult(response, method);
      if (result.ok) {
        results.push({ profile, status: "ok", ...countProductPromotions(result.result, productIds) });
        if (country === "IL") break;
      } else {
        results.push({ profile, status: result.code });
      }
    } catch (error) {
      results.push({ profile, status: error instanceof AffiliateError ? error.code : "UNEXPECTED_ERROR" });
    }
  }
  const report = { checkedAt: new Date().toISOString(), productsChecked: productIds.length, results };
  if (process.env.VERCEL_ENV === "preview") console.info("dealpilot-coupon-probe", JSON.stringify(report));
  return report;
}

const cached = unstable_cache(probe.bind(null), ["dealpilot-coupon-probe-v1", process.env.DEALPILOT_CACHE_NAMESPACE ?? "default"], { revalidate: 21600 });

export function getCouponProbe(items: { id: string; orders: number | null }[]) {
  const ids = [...items].sort((a, b) => (b.orders ?? 0) - (a.orders ?? 0) || a.id.localeCompare(b.id))
    .map((item) => item.id).filter((id) => /^\d{4,24}$/.test(id)).slice(0, 10).sort();
  return configured() && ids.length ? cached(ids) : Promise.resolve(null);
}
