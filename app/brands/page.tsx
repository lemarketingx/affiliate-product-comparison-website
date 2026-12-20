import Link from "next/link";
import { BRANDS, identifyListedBrand } from "../../lib/dealpilot/brands";
import { buildBrandDirectory } from "../../lib/dealpilot/brand-directory";
import { getCatalog } from "../../lib/aliexpress/catalog";
import { getOfferFacets } from "../../lib/providers/server";
import { isTcSlug, tcCategory } from "../../lib/providers/taxonomy";
import { PublicShell } from "../public-shell";
import BrandLogo from "../brand-logo";
import { BrandCategoryChips } from "../brand-category-chips";
import { ShieldAlert, ArrowUpLeft } from "lucide-react";
import { LinkPending } from "../link-pending";
export const dynamic = "force-dynamic";
export const metadata = { title: "מותגים מוכרים בישראל ומחו״ל | מה שווה", alternates: { canonical: "/brands" }, description: "מוצרים של מותגים מזוהים בחנויות בישראל (KSP) ומחו״ל (AliExpress). בוחרים מותג ורואים את כל המוצרים שלו, לפי קטגוריה." };

export default async function BrandsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.tc) ? sp.tc[0] : sp.tc;
  const tc = isTcSlug(raw) ? raw : null;
  const [snapshot, allFacets, tcFacets] = await Promise.all([getCatalog(), getOfferFacets({}), tc ? getOfferFacets({ tc }) : Promise.resolve(null)]);
  const aliCounts = new Map<string, number>();
  for (const item of snapshot.items) {
    const brand = identifyListedBrand(item);
    if (brand && (!tc || BRANDS.find((b) => b.slug === brand.slug)?.category === tc)) aliCounts.set(brand.slug, (aliCounts.get(brand.slug) ?? 0) + 1);
  }
  const directory = buildBrandDirectory(aliCounts, (tcFacets ?? allFacets).brand);
  // Category counts for the chips: KSP offers per category, plus the AliExpress brands' own category.
  const counts: Record<string, number> = { ...allFacets.tc };
  for (const item of snapshot.items) {
    const c = identifyListedBrand(item) ? BRANDS.find((b) => b.slug === identifyListedBrand(item)!.slug)?.category : null;
    if (c && isTcSlug(c)) counts[c] = (counts[c] ?? 0) + 1;
  }
  const activeLabel = tc ? tcCategory(tc)?.label : null;
  return <PublicShell><main id="main" className="fp-wrap fp-section fp-brands-page">
    <span className="fp-kicker">מותגים ב״מה שווה״</span>
    <h1 className="fp-catalog-title">קיר המותגים{activeLabel ? <>: {activeLabel}</> : null}</h1>
    <p className="fp-lead">מותגים עם מוצרים בחנויות בישראל (KSP) ובחו״ל (AliExpress). לוחצים על מותג כדי לראות את כל המוצרים שלו, ומסננים לפי קטגוריה כדי לדעת מה כל מותג מוכר.</p>
    <p className="fp-notice is-wait"><ShieldAlert size={18} aria-hidden="true"/> שם מותג או חנות בשם “Official” אינם אישור רשמי. בדקו את זהות המוכר לפני התשלום. הלוגואים משמשים לזיהוי בלבד ואינם מעידים על קשר עם המותג.</p>
    <BrandCategoryChips base="/brands" active={tc} counts={counts} label="סינון מותגים לפי קטגוריה" />
    {directory.length ? <div className="fp-brand-grid">
      {directory.map((b) => <Link key={b.slug} className="fp-brand-card" href={"/brands/" + b.slug + (tc ? "?tc=" + tc : "")}>
        <span className="fp-brand-card-logo" aria-hidden="true"><BrandLogo slug={b.slug} name={b.name} directory /></span>
        <strong className="fp-brand-card-name" dir="ltr">{b.name}</strong>
        <small className="at-brand-sources">
          {b.kspCount > 0 && <span>{b.kspCount.toLocaleString("he-IL")} ב־KSP</span>}
          {b.aliCount > 0 && <span>{b.aliCount.toLocaleString("he-IL")} ב־AliExpress</span>}
        </small>
        <ArrowUpLeft className="at-card-arrow" size={18} aria-hidden="true" />
        <LinkPending />
      </Link>)}
    </div> : <div className="fp-empty"><h2>אין כרגע מותגים בקטגוריה הזו</h2><p>נסו קטגוריה אחרת, או <Link href="/brands">חזרו לכל המותגים</Link>.</p></div>}
    <p className="fp-fine">מוצגים רק מותגים שיש להם כרגע מוצרים בקטלוג. מחיר סופי, משלוח וזמינות נקבעים בחנות.</p>
  </main></PublicShell>;
}
