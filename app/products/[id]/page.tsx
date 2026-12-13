import { DASHCAM_PLACEMENT, isDashcamPlacement } from "../../../lib/dealpilot/dashcam-guide";
import { WatchForm } from "../../watchlist/watch-form";
import { priceObservation } from "../../../lib/dealpilot/price-watch-server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpLeft, Calculator, ChartNoAxesCombined, Clock, ExternalLink, ListChecks, Scale } from "lucide-react";
import { ProductBuyBar } from "../../product-buy-bar";
import { getCatalog } from "../../../lib/aliexpress/catalog";
import { validAffiliateUrl } from "../../../lib/aliexpress/catalog-build";
import { identifyListedBrand } from "../../../lib/dealpilot/brands";
import { formatMoney } from "../../../lib/dealpilot/urls";
import { PublicShell } from "../../public-shell";
import { BRAND } from "../../../lib/brand";
import { ProductCard } from "../../product-card";
import { evaluateEligibility } from "../../../lib/aliexpress/quality";
import ProductGallery from "../../product-gallery";
import { getUsdRate } from "../../../lib/dealpilot/fx";
import { TaxBadge } from "../../tax-badge";
import ProductCostCalculator from "../../product-cost-calculator";
import { IMPORT_TAX } from "../../../lib/preflight/import-tax";
import { estimateIsraelTotal } from "../../../lib/preflight/tax-estimate";
import { freshnessLabel, priceAgeHours, priceHistorySeries, PRICE_WARN_AGE_HOURS } from "../../../lib/catalog-store/price-view";
import { storedPriceHistory } from "../../../lib/catalog-store/server";
import { PriceHistoryChart } from "../../price-history";
import { breadcrumbJsonLd, jsonLdString, productJsonLd } from "../../../lib/seo/structured-data";
import { siteOrigin } from "../../../lib/site-url";
import { safeSource } from "../../../lib/dealpilot/tracking";
import BrandLogo from "../../brand-logo";
import { BrandCompare, brandCompareRows } from "../../brand-compare";
import { listingProductType, productDisplayTitle } from "../../../lib/dealpilot/product-titles";
import { reviewedVariantLabel } from "../../../lib/preflight/accessory-fit";
import { ViewBeacon } from "../../view-beacon";
import { BuyingCheck } from "../buying-check";
export const dynamic = "force-dynamic";
const MAIN_PURCHASE_ID = "product-purchase-link";
import { cache, Suspense } from "react";
import { ListedOffers, aliListingRow } from "../listed-offers";

// Metadata and page body must see the same snapshot within a request.
const productCatalog = cache(() => getCatalog());

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const p = (await productCatalog()).items.find((p) => p.id === id);
  const title = p ? productDisplayTitle(p.title, identifyListedBrand(p)?.name ?? null) : null;
  return {
    title: title ? title + " | מחיר והיסטוריית בדיקות | " + BRAND.name : "המוצר אינו זמין | " + BRAND.name,
    description: title ? `בדקו את ${title}: מחיר מדווח מ־AliExpress, מועד בדיקה, היסטוריית מחירים אם זמינה והערכת עלויות יבוא לישראל. המחיר הסופי נקבע בקופה.` : "המוצר אינו מופיע כרגע בקטלוג.",
    alternates: { canonical: "/products/" + id },
  };
}
export default async function Product({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ utm_source?: string | string[]; via?: string | string[] }>;
}) {
  const { id } = await params;
  // A visitor who came from a channel post (utm_source) is credited to that channel
  // on the affiliate click; anything else stays "catalog". Only safeSource values pass.
  const { utm_source: utm, via } = await searchParams;
  const channel = safeSource(typeof utm === "string" ? utm : null);
  const clickSource = channel === "other" ? "catalog" : channel;
  if (!/^\d{4,24}$/.test(id)) notFound();
  const [snapshot, usdRate] = await Promise.all([productCatalog(), getUsdRate()]);
  const p = snapshot.items.find((p) => p.id === id);
  if (!p) {
    return (
      <PublicShell>
        <main id="main" className="bl-page">
          <div className="bl-empty">
            <h1>המוצר אינו זמין כרגע</h1>
            <p>
              המוצר אינו מופיע בקטלוג הנוכחי. אפשר לחזור לקטלוג ולבחור מוצר אחר.
            </p>
            <Link className="bl-cta" href="/deals">
              חזרה לקטלוג
            </Link>
          </div>
        </main>
      </PublicShell>
    );
  }
  const brandSlugOf = (x: typeof p) => identifyListedBrand(x)?.slug ?? null;
  const compareRows = brandCompareRows(p, snapshot.items, brandSlugOf);
  const shown = new Set(compareRows.map((x) => x.id));
  const pBrand = brandSlugOf(p);
  // More from the same brand in other categories (the comparison table covers this one).
  const moreFromBrand = pBrand
    ? snapshot.items.filter((x) => x.id !== id && !shown.has(x.id) && brandSlugOf(x) === pBrand && x.categorySlug !== p.categorySlug)
        .sort((a, b) => (b.orders ?? 0) - (a.orders ?? 0)).slice(0, 4)
    : [];
  moreFromBrand.forEach((x) => shown.add(x.id));
  const type = listingProductType(p.title);
  const similar = type && type !== "אביזר טעינה" ? snapshot.items
    .filter((x) => x.id !== id && !shown.has(x.id) && x.categorySlug === p.categorySlug && brandSlugOf(x) !== pBrand && listingProductType(x.title) === type)
    .slice(0, 4) : [];
  // Only for a price shown as current: a withheld price gets no chart either.
  const history =
    snapshot.source === "store" && p.price && p.priceStatus === "current"
      ? priceHistorySeries(await storedPriceHistory(p.id), { currency: p.currency, skuId: p.priceFields?.skuId ?? null })
      : null;
  const verified = evaluateEligibility(p).eligible;
  const brand = identifyListedBrand(p);
  const displayTitle = productDisplayTitle(p.title, brand?.name ?? null);
  const observedForWatch = priceObservation(p);
  const images = p.images?.length ? p.images : p.image ? [p.image] : [];
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat("he-IL", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jerusalem" }).format(new Date(iso));
  const updated = snapshot.fetchedAt ? fmt(snapshot.fetchedAt) : "לא זמין";
  // Database-backed items carry the observation time of the shown price; a
  // stale price is already withheld (price null) and is said so plainly.
  const priceLabel =
    p.priceStatus === "current" && p.priceObservedAt
      ? `מחיר מ־AliExpress (${p.priceMethod === "detail" ? "בדיקה לפי מזהה מוצר" : p.priceMethod === "confirmed" ? "מחיר בשקלים מחיפוש; המחיר בדולר אומת ללא שינוי בבדיקת מוצר" : "תוצאת חיפוש"}) · נבדק ${fmt(p.priceObservedAt)}`
      : p.priceStatus === "stale"
        ? `המחיר האחרון נבדק ${p.priceObservedAt ? fmt(p.priceObservedAt) : "מזמן"} ולכן אינו מוצג כעדכני`
        : p.priceStatus === "unknown"
          ? "לא התקבל מחיר תקין מ־AliExpress"
          : "מחיר מדווח מ־AliExpress";
  const fresh = freshnessLabel(p.priceObservedAt);
  const total = estimateIsraelTotal(p.currency === "ILS" && p.price ? Number(p.price) : null, usdRate, IMPORT_TAX);
  const hasLink = validAffiliateUrl(p.affiliateUrl, p.productUrl);
  const placement = via === "watch" || via === "promotions" ? "&placement=" + via : isDashcamPlacement(id, via) ? "&placement=" + DASHCAM_PLACEMENT : "";
  const affiliateHref = "/go/" + p.id + "?source=" + clickSource + placement;
  const displayedPrice = p.price && p.currency ? formatMoney(p.price, p.currency) : null;
  // Reviewed multi-variant accessory listings: the price belongs to one variant, named here.
  const variantLabel = reviewedVariantLabel(p.id, p.priceFields?.skuId);
  const canCalculate = p.currency === "ILS" && !!p.price && Number(p.price) > 0;
  const priceMayHaveChanged = (priceAgeHours(p.priceObservedAt) ?? 0) > PRICE_WARN_AGE_HOURS;
  const cta = hasLink ? (
    <a id={MAIN_PURCHASE_ID} className="bl-cta" href={affiliateHref} rel="sponsored noopener noreferrer" target="_blank">
      בדיקת מחיר ב־AliExpress <ExternalLink size={18} aria-hidden="true" />
    </a>
  ) : p.productUrl ? (
    <a className="bl-cta is-ghost" href={p.productUrl} rel="noopener noreferrer" target="_blank">
      לעמוד המקור · ללא קישור שותפים <ExternalLink size={18} aria-hidden="true" />
    </a>
  ) : (
    <p className="bl-note">לא התקבל קישור מקור תקין.</p>
  );
  return (
    <PublicShell>
      <main id="main" className="bl-page bl-product t-product-page t-import-product">
        {hasLink && <ViewBeacon page="/go" product={p.id} />}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdString([
              productJsonLd({ ...p, title: displayTitle }, siteOrigin(), brand?.name ?? null),
              breadcrumbJsonLd(siteOrigin(), [
                { name: "בית", path: "/" },
                { name: p.category, path: "/categories/" + p.categorySlug },
                { name: displayTitle, path: "/products/" + p.id },
              ]),
            ]),
          }}
        />
        <nav className="bl-crumbs" aria-label="מיקום">
          <Link href="/">בית</Link>
          <span aria-hidden="true">/</span>
          <Link href={"/categories/" + p.categorySlug}>{p.category}</Link>
        </nav>
        <header className="bl-product-heading">
          <h1 dir="auto">{displayTitle}</h1>
          <div className="bl-product-meta">
            {brand && (
              <Link className="bl-card-brand sr-product-brand" href={"/brands/" + brand.slug} dir="ltr" aria-label={"לכל מוצרי המותג " + brand.name}>
                <BrandLogo slug={brand.slug} name={brand.name} compact />
              </Link>
            )}
            {p.shopName && <span>מוכר <bdi>{p.shopName}</bdi></span>}
            {p.orders !== null && <span>{p.orders.toLocaleString("he-IL")} מכירות לפי הספק</span>}
          </div>
        </header>

        <div className="bl-product-grid">
          <section className="bl-receipt bl-product-offer" aria-label="מחיר וקנייה">
            <div className="bl-receipt-price">
              <span>{displayedPrice ? "מחיר מ־AliExpress לפני משלוח" : "מחיר מ־AliExpress"}</span>
              <strong className={displayedPrice ? undefined : "is-unavailable"} dir={displayedPrice ? "ltr" : "rtl"}>{displayedPrice ?? "אין מחיר עדכני"}</strong>
              {displayedPrice && fresh && (
                <p className={"bl-receipt-fresh" + (priceMayHaveChanged ? " is-old" : "")}>
                  <Clock size={15} aria-hidden="true" /> {fresh}{priceMayHaveChanged && " · ייתכן שהשתנה"}
                </p>
              )}
              {!displayedPrice && <p className="bl-fine">{priceLabel}</p>}
              {displayedPrice && variantLabel && <p className="bl-fine">המחיר הוא לגרסה <b dir="auto">{variantLabel}</b>. בחרו אותה אצל המוכר לפני התשלום.</p>}
            </div>

            <div className="bl-purchase-action">
              {cta}
              <p className="bl-purchase-disclosure">
                {hasLink && <>קישור שותפים. רכישה דרכו עשויה לזכות אותנו בעמלה. </>}
                המחיר הסופי והמשלוח מופיעים בקופה של AliExpress.
              </p>
            </div>
          </section>

          <div className="bl-product-media">
            <ProductGallery key={p.id} images={images} title={displayTitle} label={brand?.name ?? null} video={p.video ?? null} />
          </div>
          <section className="bl-product-tools" aria-label="עלות וכלי מחיר">
            <div className="bl-receipt-total">
              <div>
                <span>עלות משוערת לישראל</span>
                {canCalculate && total.totalIls !== null ? (
                  <strong className="bl-total">{total.label}</strong>
                ) : (
                  <p>החישוב דורש מחיר בשקלים ושער דולר עדכני.</p>
                )}
              </div>
              {canCalculate && <a className="bl-purchase-tool" href="#cost-calculator"><Calculator size={18} aria-hidden="true" /> הוסיפו משלוח במחשבון</a>}
            </div>
            {observedForWatch && <WatchForm key={observedForWatch.variant} observation={observedForWatch} title={displayTitle} />}
            {displayedPrice && <details className="bl-price-source">
              <summary>איך המחיר נבדק?</summary>
              <p>{priceLabel}</p>
              {canCalculate && total.totalIls !== null && <p>{total.note}</p>}
            </details>}
          </section>
        </div>

        <nav className="bl-product-links" aria-label="מידע וכלים למוצר">
          {history && <a href="#price-history"><ChartNoAxesCombined size={18} aria-hidden="true" /> היסטוריית מחיר</a>}
          {canCalculate && <a href="#cost-calculator"><Calculator size={18} aria-hidden="true" /> מחשבון יבוא</a>}
          {compareRows.length > 1 && <a href="#product-compare"><Scale size={18} aria-hidden="true" /> השוואת דגמים</a>}
          <a href="#catalog-offers"><ListChecks size={18} aria-hidden="true" /> הצעות מהקטלוג</a>
        </nav>

        <Suspense fallback={<p className="t-offer-loading">בודקים הצעות בקטלוג…</p>}><ListedOffers focal={aliListingRow(p)} catalog={snapshot.items} /></Suspense>

        <BuyingCheck title={p.title} market="import" />

        {history && <PriceHistoryChart history={history} />}

        {canCalculate ? (
          <div className="bl-section">
            <ProductCostCalculator key={p.id} priceILS={Number(p.price)} usdRate={usdRate} />
            <div className="fp-tax-box bl-tax-note" aria-label="מיסוי ביבוא אישי">
              <TaxBadge price={p.price} usdRate={usdRate} detail />
              <small>
                ההערכה מבוססת על תקרת הפטור הכללית של {IMPORT_TAX.exemptionUsd}$ ושיעור מע&quot;מ של {Math.round((IMPORT_TAX.vatRate ?? 0) * 100)}%. ייתכנו מס קנייה, חריגים וחיובים נוספים בהתאם למוצר.
                {usdRate ? ` שער יציג ${usdRate.rate} ₪ (${new Date(usdRate.date).toLocaleDateString("he-IL")}).` : ""} ההערכה מתייחסת לפריט אחד
                במחיר המוצג; גרסה אחרת, כמות או פריטים נוספים מאותו מוכר בתוך {IMPORT_TAX.combineWindowHours} שעות משנים את החישוב.{" "}
                <a href={IMPORT_TAX.sources[0].url} target="_blank" rel="noopener noreferrer">מחשבון רשות המסים</a>
              </small>
            </div>
          </div>
        ) : null}

        {brand && <BrandCompare rows={compareRows} currentId={p.id} brandName={brand.name} brandSlug={brand.slug} />}

        <section className="bl-section bl-checklist" aria-labelledby="bl-before-buy">
          <h2 id="bl-before-buy">מה לבדוק לפני קנייה</h2>
          {history && p.price != null && p.currency === history.currency && p.priceStatus === "current" && Number(p.price) >= history.min && (
            <p>
              {Number(p.price) === history.min
                ? "המחיר המוצג שווה למחיר הנמוך ביותר שנמדד"
                : <>המחיר המוצג גבוה ב־<bdi>{formatMoney(Number(p.price) - history.min, history.currency)}</bdi> מהמחיר הנמוך ביותר שנמדד</>}
              {" "}ב־<a href="#price-history">{history.checks} בדיקות מחיר</a> של המוצר, לפני משלוח ומסים.
            </p>
          )}
          <p>אפשר <Link prefetch={false} href={"/categories/" + p.categorySlug}>להשוות מוצרים נוספים בקטגוריית {p.category}</Link> ולבדוק את עלות המשלוח לכל דגם.</p>
          <div className={"dp-selection-policy bl-policy " + (verified ? "is-go" : "is-wait")}>
            <strong>{verified ? "בדיקות האיכות עברו" : "איכות ומקוריות לא אומתו"}</strong>
            {!verified && <p>בדקו אצל הספק את דירוג המוצר, ביקורות הקונים וזמינות המשלוח לישראל.</p>}
          </div>
          <ul>
            <li>משלוח לישראל, זמן אספקה, מלאי וגרסה מדויקת: יש לבדוק אצל המוכר.</li>
            <li>ודאו שהווריאציה שבחרתם כוללת את האביזרים הדרושים ושמחירה בקופה תואם למחיר שחישבתם.</li>
            <li>כמות מכירות אינה דירוג איכות. בדקו ביקורות אמיתיות ואת מספר המדרגים.</li>
            <li>בדקו אם נדרש אישור יבוא או תקן מיוחד (ציוד תקשורת, סוללות, חלקי רכב).</li>
            <li>בדקו מדיניות החזרות, אחריות ועמלות שחרור של חברת השילוח.</li>
          </ul>
          <p className="bl-fine">
            {snapshot.source === "store"
              ? `נתוני המוצר נשמרים במאגר ומתעדכנים בייבוא היומי. המחיר שייך לווריאציה שהספק דיווח עליה${p.priceFields?.skuId ? ` (SKU ${p.priceFields.skuId})` : ""}; מחיר הווריאציה שתבחרו, מחיר באפליקציה, קופונים ומשלוח עשויים לשנות את הסכום.`
              : `עדכון נתוני ספק: ${updated}. הקטלוג מתרענן עד כל שש שעות.`}
          </p>
        </section>

        {brand && moreFromBrand.length > 0 && (
          <section className="bl-section" aria-labelledby="sr-more-brand">
            <div className="sr-compare-head">
              <div>
                <h2 id="sr-more-brand">עוד מ־<span dir="ltr">{brand.name}</span></h2>
                <p className="bl-fine">מוצרים נוספים של המותג בקטגוריות אחרות, לפי מכירות מדווחות של הספק.</p>
              </div>
              <Link className="bl-more" href={"/brands/" + brand.slug}>כל מוצרי <span dir="ltr">{brand.name}</span> <ArrowUpLeft size={16} aria-hidden="true" /></Link>
            </div>
            <div className="bl-grid">
              {moreFromBrand.map((item) => (
                <ProductCard key={item.id} item={item} usdRate={usdRate} />
              ))}
            </div>
          </section>
        )}

        {similar.length > 0 && (
          <section className="bl-section" aria-labelledby="bl-similar">
            <h2 id="bl-similar">מוצרים דומים ממותגים אחרים</h2>
            <p className="bl-fine">השוו מחיר, מפרט וגרסה לפני הבחירה.</p>
            <div className="bl-grid">
              {similar.map((item) => (
                <ProductCard key={item.id} item={item} usdRate={usdRate} />
              ))}
            </div>
          </section>
        )}

        {hasLink && <ProductBuyBar anchorId={MAIN_PURCHASE_ID} href={affiliateHref} price={displayedPrice} />}
      </main>
    </PublicShell>
  );
}
