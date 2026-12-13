import { cache } from "react";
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
import { LocalPurchaseCost } from "../../price-comparison";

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
  const placement = typeof via === "string" && placements.has(via) ? via : "israel";
  return <PublicShell>
    <main id="main" className="bl-page bl-product ksp-product">
      <nav className="bl-crumbs" aria-label="מיקום"><Link href="/">בית</Link><span aria-hidden="true">/</span><Link href="/deals?market=il">קונים בישראל</Link></nav>
      <header className="bl-product-heading">
        <h1 dir="auto">{title}</h1>
        <div className="bl-product-meta"><MarketTag market="il" provider="KSP" />
          {offer.model && <span>דגם לפי החנות: <bdi>{offer.model}</bdi></span>}
        </div>
      </header>
      <div className="bl-product-grid">
        <section className="bl-receipt bl-product-offer" aria-label="מחיר וקנייה">
          <div className="bl-receipt-price">
            <span>מחיר אחרון שדווח מ־KSP, לפני משלוח</span>
            <strong dir="ltr">{formatShekels(view.price)}</strong>
            <p className={"bl-receipt-fresh" + (view.mayHaveChanged ? " is-old" : "")}>
              {view.checkedAt ? <>עודכן <time dateTime={view.checkedAt}>{formatDate.format(new Date(view.checkedAt))}</time></> : "מועד העדכון אינו ידוע"}
              {view.mayHaveChanged && " · ייתכן שהשתנה"}
            </p>
          </div>
          <div className="bl-purchase-action">
            <a className="bl-cta" href={"/go/ksp/" + uin + "?placement=" + placement} rel="sponsored noopener noreferrer" target="_blank">
              בדיקת מחיר ומלאי ב־KSP <ExternalLink size={17} aria-hidden="true" />
            </a>
            <p className="bl-purchase-disclosure">קישור שותפים. רכישה דרכו עשויה לזכות אותנו בעמלה. המחיר הקובע הוא בקופה של KSP.</p>
          </div>
        </section>
        <div className="bl-product-media ksp-product-image">
          <ProductImage src={offer.image_url} alt={title} lazy={false} label={offer.brand ?? "KSP"} />
        </div>
        <div className="bl-product-tools"><LocalPurchaseCost listedPrice={view.price} /></div>
      </div>
      <BuyingCheck market="local" title={title} />
    </main>
  </PublicShell>;
}
