import Link from "next/link";
import { getOfferPage } from "../../../lib/providers/server";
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
  return { title: (b?.name ?? "מותגים") + " בישראל ומחו״ל | תכל׳ס", description: b ? `מוצרי ${b.name} בחנויות בישראל ומחו״ל: מחיר בשקלים עם מועד העדכון ומידע לקנייה לישראל.` : "מוצרי מותגים בישראל ומחו״ל", alternates: { canonical: "/brands/" + slug } };
}
export default async function BrandPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { slug } = await params;
  const view = parseViewParams(await searchParams, categories.map((c) => c.slug));
  const brand = BRANDS.find(x => x.slug === slug);
  if (!brand) notFound();
  const [snap, rate, ilPage] = await Promise.all([getCatalog(), getUsdRate(), getOfferPage({ brand: brand.name }, 8)]);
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
    {["ugreen", "baseus", "essager"].includes(slug) && <Link href="/compare/chargers-65w">השוואת מטעני USB-C בהספק 65W</Link>}
    {items.length > 0 && <ul className="sr-brand-stats" aria-label={"נתוני " + brand.name + " בקטלוג"}>
      <li><b>{productsCount(items.length)}</b> בקטלוג</li>
      <li>מחיר בשקלים עם זמן בדיקה</li>
      <li>אומדן מסי יבוא לכל מוצר</li>
    </ul>}
    <p className="fp-lead">{offers.length > 0 ? <>מוצרי {brand.name} בחנויות בישראל ומחו״ל. </> : null}מוצרי {brand.name} מחו״ל אותרו ב־AliExpress וסוננו לפי נתוני המוצר והחנות. השוו מחיר בשקלים, בדקו מכירות מדווחות ובחרו את הדגם המתאים. זיהוי מותג אינו אישור מקוריות או מוכר מורשה.</p>
    </header>
    <p className="fp-notice is-wait"><ShieldAlert size={18} aria-hidden="true" /> בדקו את שם המוכר, ביקורות הקונים ותנאי משלוח לישראל לפני תשלום.</p>
    {offers.length > 0 && <section className="tc-il-strip" aria-labelledby="tc-brand-il"><div className="bl-section-head"><div><h2 id="tc-brand-il">{brand.name} בחנויות בישראל</h2><p>מוצרי {brand.name} ב־KSP, במחיר שמופיע אצל KSP.</p></div>
      {ilPage.total > offers.length && <Link className="bl-more" href={"/deals?market=il&brand=" + encodeURIComponent(brand.name)}>לכל {ilPage.total.toLocaleString("he-IL")} המוצרים בישראל</Link>}</div>
      <div className="bl-grid tc-offer-grid">{offers.map((o) => <OfferCard key={o.provider + ":" + o.external_id} offer={o} placement="brand" />)}</div><ViewBeacon page="/go/ksp/brand" /></section>}
    {items.length > 0 && offers.length > 0 && <h2 className="tc-abroad-title">{brand.name} מחו״ל (AliExpress)</h2>}
    {items.length ? <CatalogBrowser snapshot={snap} usdRate={rate} params={view} base={"/brands/" + slug} lockedBrand={slug} hideHead />
      : <div className="fp-empty"><h2>לא נמצאו כרגע מוצרים שעברו את בדיקת המותג</h2><p>לא נציג מוצרים ממוכרים לא מזוהים רק כדי למלא את העמוד.</p><Link href="/brands">לכל המותגים</Link></div>}
  </main></PublicShell>;
}
