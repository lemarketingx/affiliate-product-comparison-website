import Link from "next/link";
import type { CatalogSnapshot } from "../lib/aliexpress/catalog";
import type { ViewParams } from "../lib/aliexpress/catalog-view";
import type { UsdRate } from "../lib/preflight/tax-estimate";
import { BRANDS } from "../lib/dealpilot/brands";
import { getPublicOffers } from "../lib/providers/server";
import { offerPriceView } from "../lib/providers/offers";
import { filterOffers, marketHref, MARKETS, type MarketFilter } from "../lib/providers/market";
import CatalogBrowser from "./catalog-browser";
import { OfferCard } from "./offer-card";

/* One listing for every provider: a market switch, Israeli offers (verified prices only) and the
   abroad catalog, filtered by the same query, brand and price range. Products are never merged
   across providers here: identical-product matching does not exist yet. */
export async function MarketListing({ base, params, catalog, usdRate, title }: {
  base: "/deals" | "/search"; params: ViewParams; catalog: CatalogSnapshot; usdRate: UsdRate | null; title?: string;
}) {
  const market: MarketFilter = params.market ?? "all";
  const brandName = params.brand ? BRANDS.find((b) => b.slug === params.brand)?.name ?? null : null;
  const published = await getPublicOffers();
  // With no Israeli offers, "all" and "abroad" are the same list: the switch would only push products down.
  const showSwitch = published.length > 0 || market !== "all";
  const offers = market === "abroad" ? [] : filterOffers(published, {
    q: params.q, brandName, min: params.min, max: params.max, shownPrice: (o) => offerPriceView(o).price,
  });
  const keep = { q: params.q, brand: params.brand, cat: params.cat, min: params.min, max: params.max, sort: params.sort === "popular" ? undefined : params.sort };
  const tabs: [MarketFilter, string][] = [["all", "הכל"], ["il", MARKETS.il.nav], ["abroad", MARKETS.abroad.nav]];
  return (
    <>
      {showSwitch && <nav className="bl-wrap tc-market-switch" aria-label="איפה קונים">
        {tabs.map(([m, label]) => (
          <Link key={m} href={marketHref(base, m, keep)} aria-current={market === m ? "page" : undefined} className={m === "all" ? undefined : "is-" + m}>{label}</Link>
        ))}
      </nav>}
      {market === "il" && (
        <section className="fp-section fp-wrap bl-catalog tc-il-listing" aria-labelledby="tc-il-title">
          <div className="fp-section-head"><div>
            <h1 id="tc-il-title" className="fp-catalog-title">{params.q ? `קונים בישראל: "${params.q}"` : "קונים בישראל"}</h1>
            <p>מוצרים מחנויות בישראל, עם מחיר שבדקנו ומועד הבדיקה. אחריות, מלאי ומשלוח נבדקים אצל החנות.</p>
          </div></div>
          {offers.length ? (
            <div className="bl-grid">{offers.map((o) => <OfferCard key={o.provider + ":" + o.external_id} offer={o} placement="deals" />)}</div>
          ) : (
            <div className="tc-empty">
              <h2>{params.q || brandName || params.min !== undefined || params.max !== undefined ? "לא מצאנו בישראל מוצרים שמתאימים לחיפוש הזה" : "עוד אין כאן מוצרים מחנויות בישראל"}</h2>
              <p>אנחנו מציגים מוצר מחנות בישראל רק אחרי שבדקנו את המחיר שלו. בינתיים אפשר לחפש את אותו מוצר מחו״ל ולראות הערכת מסי יבוא.</p>
              <div className="tc-empty-actions">
                <Link className="fp-btn" href={marketHref(base, "abroad", keep)}>{MARKETS.abroad.nav}</Link>
                <Link className="fp-btn fp-btn-ghost" href="/guides">מדריכי קנייה</Link>
              </div>
            </div>
          )}
        </section>
      )}
      {market === "all" && offers.length > 0 && (
        <section className="bl-wrap tc-il-strip" aria-labelledby="tc-il-strip-title">
          <div className="bl-section-head"><div><h2 id="tc-il-strip-title">בישראל</h2><p>מחנויות בישראל, עם מחיר שבדקנו.</p></div>
            {offers.length > 4 && <Link href={marketHref(base, "il", keep)} className="bl-more">לכל {offers.length} ההצעות בישראל</Link>}</div>
          <div className="bl-grid">{offers.slice(0, 4).map((o) => <OfferCard key={o.provider + ":" + o.external_id} offer={o} placement="deals" />)}</div>
        </section>
      )}
      {market !== "il" && (
        <CatalogBrowser snapshot={catalog} usdRate={usdRate} params={params} base={base} brandFilter
          title={market === "abroad" ? (params.q ? `קונים מחו״ל: "${params.q}"` : "קונים מחו״ל") : title} />
      )}
    </>
  );
}
