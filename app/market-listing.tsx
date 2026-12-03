import Link from "next/link";
import type { CatalogSnapshot } from "../lib/aliexpress/catalog";
import type { ViewParams } from "../lib/aliexpress/catalog-view";
import type { UsdRate } from "../lib/preflight/tax-estimate";
import { BRANDS } from "../lib/dealpilot/brands";
import { getOfferPage } from "../lib/providers/server";
import { parseOfferQuery } from "../lib/providers/catalog-query";
import { marketHref, MARKETS, type MarketFilter } from "../lib/providers/market";
import CatalogBrowser from "./catalog-browser";
import { IsraelCatalog } from "./israel-catalog";
import { OfferCard } from "./offer-card";
import { ViewBeacon } from "./view-beacon";

type Raw = Record<string, string | string[] | undefined>;

/* One listing for every provider: a market switch, the Israeli (KSP) catalog searched and paged in the
   database, and the abroad (AliExpress) catalog. Products are never merged across providers here:
   identical-product matching does not exist yet. */
export async function MarketListing({ base, params, raw, catalog, usdRate, title }: {
  base: "/deals" | "/search"; params: ViewParams; raw: Raw; catalog: CatalogSnapshot; usdRate: UsdRate | null; title?: string;
}) {
  const market: MarketFilter = params.market ?? "all";
  const brandName = params.brand ? BRANDS.find((b) => b.slug === params.brand)?.name ?? null : null;
  const ilQuery = parseOfferQuery(raw);
  if (brandName) ilQuery.brand = brandName;
  // The strip on "all" uses only what both catalogs understand: the search words and the brand.
  const strip = market === "all" ? await getOfferPage({ q: ilQuery.q, brand: ilQuery.brand }, 8) : null;
  const ilAny = market !== "all" || (strip?.total ?? 0) > 0 || (await getOfferPage({}, 1)).total > 0;
  const keep = { q: params.q, brand: params.brand, cat: params.cat, min: params.min, max: params.max, sort: params.sort === "popular" ? undefined : params.sort };
  const ilHref = marketHref(base, "il", { q: ilQuery.q || undefined, brand: ilQuery.brand ?? undefined });
  const tabs: [MarketFilter, string, string][] = [["all", "הכל", marketHref(base, "all", keep)], ["il", MARKETS.il.nav, ilHref], ["abroad", MARKETS.abroad.nav, marketHref(base, "abroad", keep)]];
  return (
    <>
      {ilAny && <nav className="bl-wrap tc-market-switch" aria-label="איפה קונים">
        {tabs.map(([m, label, href]) => (
          <Link key={m} href={href} aria-current={market === m ? "page" : undefined} className={m === "all" ? undefined : "is-" + m}>{label}</Link>
        ))}
      </nav>}
      {market === "il" && <IsraelCatalog base={base} query={ilQuery} extra={{ market: "il" }} />}
      {strip && strip.items.length > 0 && (
        <section className="bl-wrap tc-il-strip" aria-labelledby="tc-il-strip-title">
          <div className="bl-section-head"><div><h2 id="tc-il-strip-title">בישראל</h2><p>מוצרים מ־KSP{ilQuery.q ? ` שמתאימים ל"${ilQuery.q}"` : ""}.</p></div>
            {strip.total > strip.items.length && <Link href={ilHref} className="bl-more">לכל {strip.total.toLocaleString("he-IL")} המוצרים בישראל</Link>}</div>
          <div className="bl-grid tc-offer-grid">{strip.items.map((o) => <OfferCard key={o.provider + ":" + o.external_id} offer={o} placement={base === "/search" ? "search" : "deals"} />)}</div>
          <ViewBeacon page={base === "/search" ? "/go/ksp/search" : "/go/ksp/deals"} />
        </section>
      )}
      {market !== "il" && (
        <CatalogBrowser snapshot={catalog} usdRate={usdRate} params={params} base={base} brandFilter
          title={market === "abroad" ? (params.q ? `קונים מחו״ל: "${params.q}"` : "קונים מחו״ל") : title} />
      )}
    </>
  );
}
