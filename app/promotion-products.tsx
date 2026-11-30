import Link from "next/link";
import { ArrowUpLeft } from "lucide-react";
import type { PublicPromotions } from "../lib/aliexpress/banners";
import type { CatalogItem } from "../lib/aliexpress/catalog";
import { promotionView, type PromotionCard } from "../lib/aliexpress/promotion-view";
import { formatMoney } from "../lib/dealpilot/urls";
import { freshnessLabel, priceAgeHours, PRICE_WARN_AGE_HOURS } from "../lib/catalog-store/price-view";
import ProductImage from "./product-image";

export const promotionEndDate = new Intl.DateTimeFormat("he-IL", {
  day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem",
});

const sponsored = { rel: "sponsored noopener noreferrer", target: "_blank" } as const;

export function PromotionCards({ products }: { products: PromotionCard[] }) {
  return <ul className="dp-promotion-grid">
    {products.map((product) => {
      const fresh = freshnessLabel(product.observedAt);
      const old = (priceAgeHours(product.observedAt) ?? 0) > PRICE_WARN_AGE_HOURS;
      const content = <>
        <span className="dp-promotion-media" aria-hidden="true"><ProductImage src={product.image} alt="" thumb lazy /></span>
        <span className="dp-promotion-body">
          <strong dir="auto">{product.title}</strong>
          <span className="dp-promotion-price"><bdi>{formatMoney(product.price, product.currency)}</bdi><small>{fresh ?? "מחיר הספק"} · {old ? "ייתכן שהשתנה" : "סופי בקופה"}</small></span>
          <span className="dp-promotion-action">{product.kind === "catalog" ? "לפרטי המוצר" : product.kind === "source" ? "קישור ישיר ל־AliExpress" : "למוצר ב־AliExpress"} <ArrowUpLeft size={15} aria-hidden="true" /></span>
        </span>
      </>;
      return <li key={product.id}>
        {product.kind === "catalog" ? <Link className="dp-promotion-card" href={product.href}>{content}</Link>
          : <a className="dp-promotion-card" href={product.href} target="_blank" rel={product.kind === "affiliate" ? sponsored.rel : "noopener noreferrer"}>{content}</a>}
      </li>;
    })}
  </ul>;
}

export function OfficialPromotionBanner({ banner }: { banner: PublicPromotions["officialBanners"][number] }) {
  return <a className="dp-official-promotion" href={`/go/b/${banner.id}`} {...sponsored}>
    {/* The original Portals creative is displayed without cropping or overlays. */}
    {banner.image && <ProductImage src={banner.image} alt="" width={600} height={200} />}
    <span><strong dir="auto">{banner.title}</strong>
      {banner.endsAt && <small>עד {promotionEndDate.format(new Date(banner.endsAt))} · שעון ישראל</small>}
      <span className="dp-promotion-action">לקמפיין ב־AliExpress <ArrowUpLeft size={15} aria-hidden="true" /></span>
    </span>
  </a>;
}

export function PromotionBanner({ title = "מבחר מ־AliExpress", text = "גלו מוצרים מרשימות AliExpress ובדקו את המחיר הסופי לפני ההזמנה.", label = "למבחר המוצרים", images = [] }: {
  title?: string; text?: string; label?: string; images?: string[];
}) {
  return <div className="dp-promotion-banner">
    <div className="dp-promotion-banner-copy">
      <strong id="home-promotions-title" dir="auto">{title}</strong>
      <p>{text}</p>
      <Link className="dp-promotion-banner-link" href="/promotions">{label} <ArrowUpLeft size={17} aria-hidden="true" /></Link>
    </div>
    {images.length > 0 && <div className="dp-promotion-banner-images" aria-hidden="true">
      {images.map((src) => <span key={src}><ProductImage src={src} alt="" width={320} height={320} thumb lazy /></span>)}
    </div>}
  </div>;
}

export async function HomePromotions({ catalog, promotions }: { catalog: Promise<{ items: CatalogItem[] }>; promotions: Promise<PublicPromotions> }) {
  const [{ items }, source] = await Promise.all([catalog, promotions]);
  const { active, selections } = promotionView(source, items);
  const campaign = active[0];
  const photos = [...new Set((campaign?.products ?? selections).flatMap((product) => product.image ? [product.image] : []))].slice(0, 2);
  return <>
    <PromotionBanner
      title={campaign?.name}
      text={campaign ? `קמפיין של AliExpress עד ${promotionEndDate.format(new Date(campaign.endsAt!))} לפי שעון ישראל.` : undefined}
      label={campaign ? "למוצרי המבצע" : undefined} images={photos}
    />
    {source.officialBanners.length > 0 && <div className="dp-official-promotions">
      {source.officialBanners.slice(0, 2).map((banner) => <OfficialPromotionBanner key={banner.id} banner={banner} />)}
    </div>}
  </>;
}
