import Link from "next/link";
import { ArrowRight, ArrowLeft, PackageSearch, ShieldCheck, Search, ArrowUpLeft } from "lucide-react";
import type { CatalogSnapshot } from "../lib/aliexpress/catalog";
import { categories, liveCategorySlugs } from "../lib/dealpilot/categories";
import { CATALOG_POLICY } from "../lib/aliexpress/catalog-build";
import { filterCatalog, pageWindow, SORTS, viewHref, type ViewParams } from "../lib/aliexpress/catalog-view";
import { ProductCard } from "./product-card";
import { Illustration } from "./illustrations";
import SortSelect from "./sort-select";
import { IMPORT_TAX } from "../lib/preflight/import-tax";
import { estimateImportTax, type UsdRate } from "../lib/preflight/tax-estimate";
import { BRANDS, identifyListedBrand } from "../lib/dealpilot/brands";
import BrandLogo from "./brand-logo";
import { productsCount } from "../lib/dealpilot/copy";

const fmt = (n: number) => n.toLocaleString("he-IL");

/**
 * Server-rendered catalog with real counts, search, category filter, sort and
 * pagination (24 per page). Works without JavaScript; only 24 cards are sent.
 */
export default function CatalogBrowser({
  snapshot,
  params,
  base,
  lockedCategory,
  title,
  usdRate = null,
  lockedBrand,
  brandFilter = false,
  hideHead = false,
}: {
  snapshot: CatalogSnapshot;
  params: ViewParams;
  base: string;
  lockedCategory?: string;
  title?: string;
  usdRate?: UsdRate | null;
  /** Brand page: every view is limited to this brand slug. */
  lockedBrand?: string;
  /** Show the row of brand logos to filter by brand (?brand=slug). */
  brandFilter?: boolean;
  /** The page renders its own h1 and notices (brand page). */
  hideHead?: boolean;
}) {
  const exemptOnly = params.tax === "exempt" && usdRate !== null;
  const brandSlug = lockedBrand ?? params.brand ?? "";
  const slugOf = (p: CatalogSnapshot["items"][number]) => identifyListedBrand(p)?.slug ?? null;
  // Brand counts are taken before the brand filter, so every chip shows its full size.
  const brandCounts = new Map<string, number>();
  if (brandFilter) for (const p of snapshot.items) { const b = slugOf(p); if (b) brandCounts.set(b, (brandCounts.get(b) ?? 0) + 1); }
  const brandChips = brandFilter ? BRANDS.filter((b) => (brandCounts.get(b.slug) ?? 0) > 0).sort((a, b) => (brandCounts.get(b.slug) ?? 0) - (brandCounts.get(a.slug) ?? 0)) : [];
  const branded = brandSlug ? snapshot.items.filter((p) => slugOf(p) === brandSlug) : snapshot.items;
  const pool = exemptOnly
    ? branded.filter((p) => estimateImportTax(p.currency === "ILS" ? Number(p.price) : null, usdRate, IMPORT_TAX).status === "exempt")
    : branded;
  const view = filterCatalog(pool, { ...params, cat: lockedCategory ?? params.cat });
  const published = branded.length;
  const href = (p: Partial<ViewParams>) => viewHref(base, { ...params, ...p }, Boolean(lockedCategory));
  const activeCat = lockedCategory ?? params.cat;
  const filtered = Boolean(params.q || activeCat || exemptOnly || (params.brand && !lockedBrand) || params.min !== undefined || params.max !== undefined);
  return (
    <section className="fp-section fp-wrap fp-catalog bl-catalog" id="products">
      {!hideHead && <><div className="fp-section-head">
        <div>
          <h1 className="fp-catalog-title">{title ?? "מוצרי מותגים. מידע שמקל לבחור."}</h1>
          <p>
            {snapshot.available
              ? "מחפשים לפי מותג, סוג מוצר או מחיר, רואים מתי המחיר נבדק ומקבלים הערכה למסי היבוא. לפני התשלום מאמתים את המוכר והמשלוח ב־AliExpress."
              : "הקטלוג אינו זמין כרגע. נסו שוב מאוחר יותר."}
          </p>
        </div>
      </div>
      <details className="dp-selection-policy fp-notice bl-policy-line">
        <summary>
          <ShieldCheck size={18} aria-hidden="true" />
          <strong>רק מותגים מזוהים · מקוריות המוצר טרם אומתה</strong>
          <span className="bl-policy-more">איך בחרנו?</span>
        </summary>
        <div>
          <p>
            המוצרים עברו זיהוי מותג בהצלבת שם המוצר ונתוני חנות/ספק, עם לפחות {fmt(CATALOG_POLICY.minimumReportedSalesExclusive + 1)} מכירות מדווחות, מחיר בשקלים, כותרת בעברית וקישור
            שותפים תקין. דירוג 4.7 ומעלה, ביקורות מישראל ומשלוח לישראל טרם אומתו.
          </p>
          <small>מכירות מדווחות הן נתון של הספק לתקופה אחרונה, לא בדיקת איכות. בדקו דירוג, ביקורות ומשלוח ב־AliExpress לפני רכישה.</small>
        </div>
      </details></>}

      {brandChips.length > 0 && (
        <nav className="sr-brand-filter" aria-label="סינון לפי מותג">
          <Link href={viewHref(base, { q: params.q, sort: params.sort, cat: params.cat, tax: params.tax, min: params.min, max: params.max, market: params.market })} aria-current={!params.brand ? "page" : undefined} className="sr-brand-chip is-all">
            כל המותגים
          </Link>
          {brandChips.map((b) => (
            <Link key={b.slug} className="sr-brand-chip" href={viewHref(base, { q: params.q, sort: params.sort, cat: params.cat, tax: params.tax, brand: b.slug, min: params.min, max: params.max, market: params.market })}
              aria-current={params.brand === b.slug ? "page" : undefined} aria-label={b.name + " - " + brandCounts.get(b.slug) + " מוצרים"}>
              <BrandLogo slug={b.slug} name={b.name} compact />
              <small aria-hidden="true">{brandCounts.get(b.slug)}</small>
            </Link>
          ))}
        </nav>
      )}

      <form className="fp-filters" action={base} method="get" role="search" aria-label="סינון הקטלוג">
        {!lockedCategory && (
          <nav className="fp-tabs" aria-label="קטגוריות">
            <Link href={viewHref(base, { q: params.q, sort: params.sort, tax: params.tax, brand: params.brand, min: params.min, max: params.max, market: params.market })} aria-current={!activeCat ? "page" : undefined}>
              הכול
            </Link>
            {categories.filter((c) => liveCategorySlugs(branded).has(c.slug)).map((c) => (
              <Link key={c.slug} href={viewHref(base, { q: params.q, sort: params.sort, cat: c.slug, tax: params.tax, brand: params.brand, min: params.min, max: params.max, market: params.market })} aria-current={activeCat === c.slug ? "page" : undefined}>
                {c.label}
              </Link>
            ))}
          </nav>
        )}
        {params.cat && !lockedCategory && <input type="hidden" name="cat" value={params.cat} />}
        {params.brand && !lockedBrand && <input type="hidden" name="brand" value={params.brand} />}
        {params.market && <input type="hidden" name="market" value={params.market} />}
        <div className="fp-filter-inputs">
          <label className="fp-field">
            <Search size={18} aria-hidden="true" />
            <input name="q" defaultValue={params.q} maxLength={80} placeholder="חיפוש בקטלוג" aria-label="סינון לפי שם מוצר" />
          </label>
          <SortSelect name="sort" value={params.sort} options={SORTS} />
          <details className="fp-price-range" open={params.min !== undefined || params.max !== undefined || params.tax === "exempt"}>
            <summary>מחיר ומסים{params.min !== undefined || params.max !== undefined ? `: ${params.min ?? 0}–${params.max ?? "∞"} ₪` : ""}</summary>
            <span className="fp-price-inputs">
              <input name="min" type="number" inputMode="numeric" min={0} step={1} defaultValue={params.min ?? ""} placeholder="מ־ ₪" aria-label="מחיר מינימלי בשקלים" />
              <span aria-hidden="true">–</span>
              <input name="max" type="number" inputMode="numeric" min={0} step={1} defaultValue={params.max ?? ""} placeholder="עד ₪" aria-label="מחיר מקסימלי בשקלים" />
            </span>
            {usdRate && (
              <label className="fp-tax-toggle">
                <input type="checkbox" name="tax" value="exempt" defaultChecked={params.tax === "exempt"} />
                רק מוצרים פטורים ממסים (עד {IMPORT_TAX.exemptionUsd}$)
              </label>
            )}
          </details>
          <button className="fp-btn fp-btn-sm" type="submit">סינון</button>
        </div>
      </form>

      <p className="fp-status-line" role="status">
        {snapshot.warming ? (
          "הקטלוג מתעדכן ברקע"
        ) : snapshot.available ? (
          <>
            <strong>{productsCount(view.total)}</strong> {filtered ? (view.total === 1 ? "עבר את הסינון" : "עברו את הסינון") : "בקטלוג"}
            {filtered && <> מתוך {fmt(published)} שפורסמו</>}
            {view.total > 0 && (
              <> · מוצגים {fmt(view.start + 1)}–{fmt(view.start + view.items.length)} · עמוד {fmt(view.page)} מתוך {fmt(view.pages)}</>
            )}
            {snapshot.fetchedAt && (
              <span className="bl-status-time">
                {" · נתוני ספק מ־" +
                  new Intl.DateTimeFormat("he-IL", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" }).format(new Date(snapshot.fetchedAt))}
              </span>
            )}
          </>
        ) : (
          "ממתינים לחיבור הקטלוג"
        )}
      </p>
      {snapshot.warming ? (
        <div className="fp-empty" role="status">
          <span><PackageSearch size={34} /></span>
          <h3>הקטלוג מתעדכן ממש עכשיו</h3>
          <p>אנחנו שולפים את המוצרים מ־AliExpress ברקע. רעננו את הדף בעוד כחצי דקה.</p>
        </div>
      ) : view.items.length ? (
        <div className="fp-grid">
          {view.items.map((item, i) => (
            <ProductCard item={item} key={item.id} eager={i < 4} usdRate={usdRate} query={params.q ?? ""} />
          ))}
        </div>
      ) : (
        <div className="fp-empty">
          <Illustration name="nomatch" />
          <h3>
            {!snapshot.available
              ? "קצת סבלנות, הגילוי בדרך."
              : snapshot.available && lockedCategory && !params.q && !exemptOnly
                ? "עדיין אין כאן מוצרים שעברו את הבדיקות"
                : "לא נמצאו מוצרים בסינון הזה"}
          </h3>
          <p>
            {!snapshot.available
              ? "אין כרגע נתוני מוצרים להצגה. בינתיים אפשר לעיין במדריך הקנייה."
              : snapshot.available && lockedCategory && !params.q && !exemptOnly
                ? "אנחנו מפרסמים רק מוצרים שהמותג שלהם אומת מול נתוני החנות, עם מחיר שנבדק. מוצרים חדשים נבדקים כל יום."
                : "נסו מונח חיפוש אחר או הסירו אחד מהמסננים."}
          </p>
          {snapshot.available && lockedCategory && !params.q && !exemptOnly && (
            <Link className="fp-link" href="/deals">לכל מוצרי המותגים <ArrowUpLeft size={17} /></Link>
          )}
          {!snapshot.available && (
            <Link className="fp-link" href="/guides">איך קונים חכם <ArrowUpLeft size={17} /></Link>
          )}
        </div>
      )}

      {view.pages > 1 && (
        <nav className="fp-pager" aria-label="עמודי קטלוג">
          {view.page > 1 ? (
            <Link className="fp-pager-step" href={href({ page: view.page - 1 })} rel="prev">
              <ArrowRight size={16} aria-hidden="true" /> הקודם
            </Link>
          ) : <span className="fp-pager-step is-off" aria-hidden="true"><ArrowRight size={16} /> הקודם</span>}
          <ol>
            {pageWindow(view.page, view.pages).map((n, i) =>
              n === "gap" ? (
                <li key={"g" + i} aria-hidden="true">…</li>
              ) : (
                <li key={n}>
                  <Link href={href({ page: n })} aria-current={n === view.page ? "page" : undefined} aria-label={"עמוד " + n}>
                    {n}
                  </Link>
                </li>
              ),
            )}
          </ol>
          {view.page < view.pages ? (
            <Link className="fp-pager-step" href={href({ page: view.page + 1 })} rel="next">
              הבא <ArrowLeft size={16} aria-hidden="true" />
            </Link>
          ) : <span className="fp-pager-step is-off" aria-hidden="true">הבא <ArrowLeft size={16} /></span>}
        </nav>
      )}
      <p className="fp-fine">
        חלק מקישורי הקנייה עשויים לזכות אותנו בעמלה. איננו מוכרים את המוצרים; המחיר הסופי, תנאי המשלוח והזמינות נקבעים
        ב־AliExpress. <Link href="/disclosure">גילוי נאות</Link> · <Link href="/about">איך אנחנו עובדים</Link>
      </p>
      <p className="fp-tax-note">
        {usdRate ? (
          <>
            הערכת מיסוי ביבוא אישי: תקרת הפטור הכללית היא {IMPORT_TAX.exemptionUsd}$ ושיעור המע&quot;מ {Math.round((IMPORT_TAX.vatRate ?? 0) * 100)}%. ייתכנו חריגים, מס קנייה וחיובים נוספים לפי סוג המוצר. לכל מוצר מסומן אם הוא צפוי
            להיות פטור, לפי השער היציג ({usdRate.rate} ₪, {new Date(usdRate.date).toLocaleDateString("he-IL")}). כמה פריטים מאותו מוכר נספרים יחד.{" "}
            <a href={IMPORT_TAX.sources[0].url} target="_blank" rel="noopener noreferrer">מקור: רשות המסים</a>
          </>
        ) : (
          <>שער הדולר אינו זמין כרגע, ולכן סימון המיסוי לכל מוצר לא חושב.</>
        )}
      </p>
    </section>
  );
}
