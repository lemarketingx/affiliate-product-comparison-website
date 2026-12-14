import Link from "next/link";
import type { CatalogItem } from "../lib/aliexpress/catalog";
import { formatMoney, formatShekels } from "../lib/dealpilot/urls";
import ProductImage from "./product-image";
import BrandLogo from "./brand-logo";
import { evaluateEligibility } from "../lib/aliexpress/quality";
import { TaxBadge } from "./tax-badge";
import { IMPORT_TAX } from "../lib/preflight/import-tax";
import { estimateIsraelTotal } from "../lib/preflight/tax-estimate";
import { identifyListedBrand } from "../lib/dealpilot/brands";
import { freshnessLabel, priceAgeHours, PRICE_WARN_AGE_HOURS } from "../lib/catalog-store/price-view";
import type { UsdRate } from "../lib/preflight/tax-estimate";
import { productDisplayTitle } from "../lib/dealpilot/product-titles";
import { MarketTag } from "./market-tag";
import { explainRelevance } from "../lib/tachles/relevance";

/* "השורה התחתונה" card: brand, title, the price as a receipt line, and when
   that price was last checked. The whole card links to the product page. */
export function ProductCard({ item, eager = false, usdRate = null, query = "" }: { item: CatalogItem; eager?: boolean; usdRate?: UsdRate | null; query?: string }) {
  const verified = evaluateEligibility(item).eligible;
  const brand = identifyListedBrand(item);
  const displayTitle = productDisplayTitle(item.title, brand?.name ?? null);
  const fresh = freshnessLabel(item.priceObservedAt);
  const why = query ? explainRelevance(query, { title: item.title, category: item.category, price: item.price ? Number(item.price) : null, currency: item.currency }) : null;
  const israel = estimateIsraelTotal(item.currency === "ILS" && item.price ? Number(item.price) : null, usdRate, IMPORT_TAX);
  return (
    <article className="dp-product bl-card">
      <div className="bl-card-media" aria-hidden="true">
        <ProductImage src={item.image} alt="" thumb lazy={!eager} label={brand?.name ?? null} />
      </div>
      <div className="bl-card-body">
        <div className="bl-card-top">
          {brand ? (
            <Link className="bl-card-brand" href={"/brands/" + brand.slug} dir="ltr" aria-label={"לכל מוצרי המותג " + brand.name}>
              <BrandLogo slug={brand.slug} name={brand.name} compact />
            </Link>
          ) : (
            <span />
          )}
          <span className="bl-card-cat">{item.category}</span>
        </div>
        <MarketTag market="abroad" provider="AliExpress" />
        <h3 dir="auto">
          <Link href={"/products/" + item.id} aria-label={"פרטי " + displayTitle}>
            {displayTitle}
          </Link>
        </h3>
        <div className="dp-product-price">
          {item.price ? (
            <strong dir="ltr">{formatMoney(item.price, item.currency)}</strong>
          ) : (
            <strong className="is-none">אין מחיר עדכני</strong>
          )}
        </div>
        <p className="bl-card-orders">
          {item.orders !== null ? item.orders.toLocaleString("he-IL") + " מכירות מדווחות לפי הספק" : "נתוני מכירות אינם זמינים"}
        </p>
        {verified && item.quality?.rating && (
          <p className="bl-card-orders">
            דירוג {item.quality.rating.value.toFixed(1)}/5 · {item.quality.israelReviews?.count} ביקורות מישראל
          </p>
        )}
        {item.priceStatus !== undefined && (
          <small className={"bl-card-fresh" + (fresh && item.price ? "" : " is-unknown") + ((priceAgeHours(item.priceObservedAt) ?? 0) > PRICE_WARN_AGE_HOURS ? " is-old" : "")}>
            {item.price
              ? (fresh ?? "זמן הבדיקה אינו ידוע") + ((priceAgeHours(item.priceObservedAt) ?? 0) > PRICE_WARN_AGE_HOURS ? " · ייתכן שהשתנה" : "")
              : "המחיר האחרון לא עדכני ולכן אינו מוצג"}
          </small>
        )}
        {why && why.reasons.length > 0 && (
          <p className="bl-card-why" data-testid="relevance">
            <b>למה זה מופיע:</b> {why.reasons.map((r) => r.text).join(" · ")}. <span>{why.note}</span>
          </p>
        )}
        <TaxBadge price={item.currency === "ILS" ? item.price : null} usdRate={usdRate} />
        {israel.totalIls !== null && israel.atLeast && (
          <p className="bl-card-total">
            לישראל: לפחות <strong dir="ltr">{formatShekels(israel.totalIls)}</strong> לפני משלוח
          </p>
        )}
        <div className="bl-card-foot">
          <Link className="bl-card-action" href={"/products/" + item.id}>פרטים ובדיקת מחיר ←</Link>
        </div>
      </div>
    </article>
  );
}
