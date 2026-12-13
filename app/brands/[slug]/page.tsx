import Link from "next/link";
import { DASHCAM_GUIDE_PATH } from "../../../lib/dealpilot/dashcam-guide";
import { getOfferPage, getOfferFacets } from "../../../lib/providers/server";
import { kspBrandForSlug } from "../../../lib/dealpilot/brand-directory";
import { parseOfferQuery, offerQueryHref } from "../../../lib/providers/catalog-query";
import { tcCategory } from "../../../lib/providers/taxonomy";
import { BrandCategoryChips } from "../../brand-category-chips";
import { OfferCard } from "../../offer-card";
import { notFound } from "next/navigation";
import { BRANDS, identifyListedBrand } from "../../../lib/dealpilot/brands";
import { getCatalog } from "../../../lib/aliexpress/catalog";
import { getUsdRate } from "../../../lib/dealpilot/fx";
import { PublicShell } from "../../public-shell";
import CatalogBrowser from "../../catalog-browser";
import { parseViewParams } from "../../../lib/aliexpress/catalog-view";
import { categories } from "../../../lib/dealpilot/categories";
import BrandLogo from "../../brand-logo";
import { ShieldAlert } from "lucide-react";
import { breadcrumbJsonLd, itemListJsonLd, jsonLdString } from "../../../lib/seo/structured-data";
import { siteOrigin } from "../../../lib/site-url";
import { productsCount } from "../../../lib/dealpilot/copy";
import { ViewBeacon } from "../../view-beacon";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = BRANDS.find(x => x.slug === slug);
  const facets = await getOfferFacets({});
  const kspName = kspBrandForSlug(slug, facets.brand);
  const name = b?.name ?? kspName;
  if (!name) return { title: "מותגים | תכל׳ס", robots: { index: false } };
  const count = facets.brand.find(([n]) => n.toLowerCase() === name.toLowerCase())?.[1] ?? 0;
  // A KSP-only brand page is indexed only with 3 or more products (thin pages stay reachable, not indexed).
  const thin = !b && count < 3;
  return { title: name + " בישראל ומחו״ל | תכל׳ס", alternates: { canonical: "/brands/" + slug }, robots: thin ? { index: false, follow: true } : undefined,
    description: `מוצרי ${name} בחנויות בישראל ומחו״ל: מחיר מהחנות עם מועד העדכון. המחיר הסופי נקבע בקופה.` };
}
export default async function BrandPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const view = parseViewParams(sp, categories.map((c) => c.slug));
  const oq = parseOfferQuery(sp);
  const brand = BRANDS.find(x => x.slug === slug);
  const allFacets = await getOfferFacets({});
  const kspName = kspBrandForSlug(slug, allFacets.brand);
  if (!brand && !kspName) notFound();
  if (!brand) return <KspBrandPage slug={slug} name={kspName!} oq={oq} />;
  const brandFacets = await getOfferFacets({ brand: brand.name });
  const [snap, rate, ilPage] = await Promise.all([getCatalog(), getUsdRate(), getOfferPage({ brand: brand.name, tc: oq.tc }, 8)]);
  const offers = ilPage.items;
  const items = snap.items.filter(x => identifyListedBrand(x)?.slug === slug);
  const origin = siteOrigin();
  const ld = [breadcrumbJsonLd(origin, [{ name: "בית", path: "/" }, { name: "מותגים", path: "/brands" }, { name: brand.name, path: "/brands/" + slug }]),
    ...(items.length ? [itemListJsonLd(origin, items.map(i => i.id))] : [])];
  return <PublicShell><main id="main" className="fp-wrap fp-section fp-brands-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(ld) }} />
    <nav className="fp-crumbs"><Link href="/">בית</Link> / <Link href="/brands">מותגים</Link> / <span dir="ltr">{brand.name}</span></nav>
    <header className="sr-brand-band">
    <span aria-hidden="true"><BrandLogo slug={brand.slug} name={brand.name}/></span>
    <h1 className="fp-catalog-title dp-brand-heading"><bdi>{brand.name}</bdi> {offers.length ? "בישראל ומחו״ל" : "ב־AliExpress"}</h1>
    {slug === "70mai" && <Link href={DASHCAM_GUIDE_PATH}>השוואת שלוש מצלמות דרך של 70mai</Link>}
    {["ugreen", "baseus", "essager"].includes(slug) && <Link href="/compare/chargers-65w">השוואת מטעני USB-C בהספק 65W</Link>}
    {items.length > 0 && <ul className="sr-brand-stats" aria-label={"נתוני " + brand.name + " בקטלוג"}>
      <li><b>{productsCount(items.length)}</b> בקטלוג</li>
      <li>מחיר בשקלים עם זמן בדיקה</li>
      <li>אומדן מסי יבוא לכל מוצר</li>
    </ul>}
    <p className="fp-lead">{offers.length > 0 ? <>מוצרי {brand.name} בחנויות בישראל ומחו״ל. </> : null}מוצרי {brand.name} מחו״ל אותרו ב־AliExpress וסוננו לפי נתוני המוצר והחנות. השוו מחיר בשקלים, בדקו מכירות מדווחות ובחרו את הדגם המתאים. זיהוי מותג אינו אישור מקוריות או מוכר מורשה.</p>
    </header>
    <p className="fp-notice is-wait"><ShieldAlert size={18} aria-hidden="true" /> בדקו את שם המוכר, ביקורות הקונים ותנאי משלוח לישראל לפני תשלום.</p>
    {Object.keys(brandFacets.tc).length > 0 && <section className="at-brand-sells" aria-labelledby="at-sells"><h2 id="at-sells">מה {brand.name} מוכר</h2><p>לפי המוצרים של המותג בחנויות בישראל. לחצו על קטגוריה כדי לסנן.</p><BrandCategoryChips base={"/brands/" + slug} active={oq.tc} counts={brandFacets.tc} label={"קטגוריות של " + brand.name} /></section>}
    {offers.length > 0 && <section className="tc-il-strip" aria-labelledby="tc-brand-il"><div className="bl-section-head"><div><h2 id="tc-brand-il">{brand.name} בחנויות בישראל</h2><p>מוצרי {brand.name} ב־KSP, במחיר שמופיע אצל KSP.</p></div>
      {ilPage.total > offers.length && <Link className="bl-more" href={"/deals?market=il&brand=" + encodeURIComponent(brand.name)}>לכל {ilPage.total.toLocaleString("he-IL")} המוצרים בישראל</Link>}</div>
      <div className="bl-grid tc-offer-grid">{offers.map((o) => <OfferCard key={o.provider + ":" + o.external_id} offer={o} placement="brand" />)}</div><ViewBeacon page="/go/ksp/brand" /></section>}
    {items.length > 0 && offers.length > 0 && <h2 className="tc-abroad-title">{brand.name} מחו״ל (AliExpress)</h2>}
    {items.length ? <CatalogBrowser snapshot={snap} usdRate={rate} params={view} base={"/brands/" + slug} lockedBrand={slug} hideHead />
      : offers.length > 0 ? null : <div className="fp-empty"><h2>לא נמצאו כרגע מוצרים שעברו את בדיקת המותג</h2><p>לא נציג מוצרים ממוכרים לא מזוהים רק כדי למלא את העמוד.</p><Link href="/brands">לכל המותגים</Link></div>}
  </main></PublicShell>;
}

async function KspBrandPage({ slug, name, oq }: { slug: string; name: string; oq: ReturnType<typeof parseOfferQuery> }) {
  const base = "/brands/" + slug;
  const [facets, page] = await Promise.all([getOfferFacets({ brand: name }), getOfferPage({ brand: name, tc: oq.tc, page: oq.page }, 24)]);
  const lastPage = Math.max(1, Math.ceil(page.total / 24));
  const origin = siteOrigin();
  const ld = [breadcrumbJsonLd(origin, [{ name: "בית", path: "/" }, { name: "מותגים", path: "/brands" }, { name: name, path: base }])];
  return <PublicShell><main id="main" className="fp-wrap fp-section fp-brands-page">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(ld) }} />
    <nav className="fp-crumbs"><Link href="/">בית</Link> / <Link href="/brands">מותגים</Link> / <span dir="ltr">{name}</span></nav>
    <header className="sr-brand-band">
      <span aria-hidden="true"><BrandLogo slug={slug} name={name} /></span>
      <h1 className="fp-catalog-title dp-brand-heading"><bdi>{name}</bdi> בחנויות בישראל</h1>
      <ul className="sr-brand-stats" aria-label={"נתוני " + name}><li><b>{productsCount(facets.total)}</b> ב־KSP</li><li>מחיר בשקלים עם מועד עדכון</li></ul>
    </header>
    <p className="fp-notice is-wait"><ShieldAlert size={18} aria-hidden="true" /> בדקו את הפרטים באתר החנות לפני הרכישה. המחיר הסופי נקבע שם. הלוגו משמש לזיהוי בלבד ואינו מעיד על קשר עם המותג.</p>
    <section className="at-brand-sells" aria-labelledby="at-sells"><h2 id="at-sells">מה {name} מוכר</h2><p>לפי המוצרים של המותג ב־KSP. לחצו על קטגוריה כדי לסנן.</p>
      <BrandCategoryChips base={base} active={oq.tc} counts={facets.tc} label={"קטגוריות של " + name} /></section>
    {page.items.length ? <div className="bl-grid tc-offer-grid">{page.items.map((o) => <OfferCard key={o.provider + ":" + o.external_id} offer={o} placement="brand" />)}</div>
      : <div className="fp-empty"><h2>אין כרגע מוצרים בקטגוריה הזו</h2><p><Link href={base}>לכל המוצרים של {name}</Link></p></div>}
    {lastPage > 1 && <nav className="fp-pager" aria-label="עמודים">
      {oq.page > 1 && <Link className="fp-pager-step" href={offerQueryHref(base, oq, { page: oq.page - 1, brand: null })}>הקודם</Link>}
      <span>עמוד {oq.page} מתוך {lastPage}</span>
      {oq.page < lastPage && <Link className="fp-pager-step" href={offerQueryHref(base, oq, { page: oq.page + 1, brand: null })}>הבא</Link>}
    </nav>}
    <ViewBeacon page="/go/ksp/brand" />
    <p className="tc-listing-note">מחירי KSP מממשק השותפים של KSP. קישורי רכישה הם קישורי שותפים. <Link href="/disclosure">גילוי נאות</Link></p>
  </main></PublicShell>;
}
