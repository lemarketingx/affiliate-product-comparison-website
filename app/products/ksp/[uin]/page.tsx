import { cache, Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { getPublicOfferById } from "../../../../lib/providers/server";
import { offerPriceView, safeOfferUrl } from "../../../../lib/providers/offers";
import { hebrewGershayim } from "../../../../lib/providers/text";
import { formatShekels } from "../../../../lib/dealpilot/urls";
import { MarketTag } from "../../../market-tag";
import ProductImage from "../../../product-image";
import { PublicShell } from "../../../public-shell";
import { BuyingCheck } from "../../buying-check";
import { ListedOffers, kspListingRow } from "../../listed-offers";

export const dynamic = "force-dynamic";
const byUin = cache(getPublicOfferById);
const formatDate = new Intl.DateTimeFormat("he-IL", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jerusalem" });
const placements = new Set(["home", "israel", "deals", "search", "brand"]);

export async function generateMetadata({ params }: { params: Promise<{ uin: string }> }) {
  const { uin } = await params;
  const offer = await byUin(uin);
  return { title: offer ? hebrewGershayim(offer.name) + " | בדיקה לפני קנייה | תכל׳ס" : "המוצר אינו זמין | תכל׳ס",
    robots: { index: false, follow: true }, alternates: { canonical: "/products/ksp/" + uin } };
}

export default async function KspProduct({ params, searchParams }: {
  params: Promise<{ uin: string }>;
  searchParams: Promise<{ via?: string | string[] }>;
}) {
  const [{ uin }, { via }] = await Promise.all([params, searchParams]);
  const offer = await byUin(uin);
  if (!offer || !safeOfferUrl(offer)) notFound();
  const view = offerPriceView(offer);
  if (view.price === null) notFound();
  const title = hebrewGershayim(offer.name);
  const headline = title.split(/\s+-\s+/)[0].replace(/(?:\b(?:EAN(?:-13)?|GTIN(?:-?(?:8|12|13|14))?|UPC(?:-A)?)\b|ברקוד)\s*[:#-]?\s*\d{8,14}(?!\d)/gi, "").trim() || title;
  const placement = typeof via === "string" && placements.has(via) ? via : "israel";
  return <PublicShell>
    <main id="main" className="bl-page bl-product ksp-product t-product-page">
      <nav className="bl-crumbs" aria-label="מיקום"><Link href="/">בית</Link><span aria-hidden="true">/</span><Link href="/deals?market=il">קונים בישראל</Link></nav>
      <div className="t-product-hero">
        <div className="t-hero-image">
          <ProductImage src={offer.image_url} alt={title} lazy={false} label={offer.brand ?? "KSP"} />
        </div>
        <div className="t-hero-info">
          <MarketTag market="il" provider="KSP" />
          <h1 dir="auto">{headline}</h1>
          {headline !== title && <details className="t-full-title"><summary>שם המוצר המלא כפי שמופיע בחנות</summary><p dir="auto">{title}</p></details>}
          <p className="t-hero-price" dir="ltr">{formatShekels(view.price)}</p>
          <p className="t-hero-date">
            מחיר אחרון שדווח, לפני משלוח.{" "}
            {view.checkedAt ? <>עודכן <time dateTime={view.checkedAt}>{formatDate.format(new Date(view.checkedAt))}</time>.</> : "מועד העדכון אינו ידוע."}
            {view.mayHaveChanged && " ייתכן שהשתנה."}
          </p>
          <a className="bl-cta t-hero-cta" href={"/go/ksp/" + uin + "?placement=" + placement} rel="sponsored noopener noreferrer" target="_blank">
            בדיקת מחיר ומלאי ב־KSP <ExternalLink size={17} aria-hidden="true" />
          </a>
          <p className="bl-purchase-disclosure">קישור שותפים. המחיר והמלאי הקובעים מופיעים בחנות.</p>
        </div>
      </div>
      <Suspense fallback={<p className="t-offer-loading">בודקים הצעות בקטלוג…</p>}><ListedOffers focal={kspListingRow(offer)} /></Suspense>
      <BuyingCheck market="local" title={title} />
    </main>
  </PublicShell>;
}
