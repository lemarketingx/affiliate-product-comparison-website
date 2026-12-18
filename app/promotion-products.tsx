import Link from "next/link";
import { ArrowUpLeft } from "lucide-react";
import type { PublicPromotions } from "../lib/aliexpress/banners";
import type { CatalogItem } from "../lib/aliexpress/catalog";
import { promotionView, type PromotionCard } from "../lib/aliexpress/promotion-view";
import { formatMoney } from "../lib/dealpilot/urls";
import { freshnessLabel, priceAgeHours, PRICE_WARN_AGE_HOURS } from "../lib/catalog-store/price-view";
import { campaignPeriod, campaignZoneLabels, currentCampaignAnnouncement, type CampaignAnnouncement } from "../lib/aliexpress/campaign-announcement";
import { getStoredCampaignAnnouncement } from "../lib/aliexpress/campaign-announcement-server";
import ProductImage from "./product-image";
import { nowMs } from "../lib/tachles/clock";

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
  if (!banner.endsAt || !(Date.parse(banner.endsAt) > nowMs())) return null;
  return <a className="dp-official-promotion" href={`/go/b/${banner.id}`} {...sponsored}>
    {/* The original Portals creative is displayed without cropping or overlays. */}
    {banner.image && <ProductImage src={banner.image} alt="" width={600} height={200} />}
    <span><strong dir="auto">{banner.title}</strong>
      {banner.endsAt && <small>עד {promotionEndDate.format(new Date(banner.endsAt))} · שעון ישראל</small>}
      <span className="dp-promotion-action">לקמפיין ב־AliExpress <ArrowUpLeft size={15} aria-hidden="true" /></span>
    </span>
  </a>;
}

export function PromotionBanner({ title, period, campaignAnnouncement }: {
  title?: string; period?: string; campaignAnnouncement?: CampaignAnnouncement | null;
}) {
  const announcement = campaignAnnouncement ?? (title ? null : currentCampaignAnnouncement());
  if (!announcement && !(title && period)) return null;
  return <div className="dp-promotion-banner">
    <div className="dp-promotion-banner-copy">
      <strong id="home-promotions-title" dir="auto">{announcement ? <>{announcement.title} <span>ב־AliExpress</span></> : title}</strong>
      {announcement ? <p className="dp-promotion-banner-dates"><bdi dir="ltr">{campaignPeriod(announcement)}</bdi> · {campaignZoneLabels[announcement.timeZone]}</p>
        : period && <p className="dp-promotion-banner-dates">{period}</p>}
      <p>גלו את מבחר המוצרים שריכזנו לקונים בישראל.</p>
      <Link className="dp-promotion-banner-link" href="/promotions">למבחר המוצרים <ArrowUpLeft size={17} aria-hidden="true" /></Link>
    </div>
    {/* Local WebP sized for the banner. The shopping artwork is decorative. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="dp-promotion-banner-art" src="/banners/campaign-shopping-neon.webp" alt="" width={900} height={600} loading="lazy" />
  </div>;
}

export async function HomePromotions({ catalog, promotions }: { catalog: Promise<{ items: CatalogItem[] }>; promotions: Promise<PublicPromotions> }) {
  const [{ items }, source, campaignAnnouncement] = await Promise.all([catalog, promotions, getStoredCampaignAnnouncement()]);
  const { active } = promotionView(source, items);
  const campaign = active[0];
  return <>
    <PromotionBanner
      title={campaignAnnouncement ? undefined : campaign?.name}
      campaignAnnouncement={campaignAnnouncement}
      period={campaign ? `עד ${promotionEndDate.format(new Date(campaign.endsAt!))} · שעון ישראל` : undefined}
    />
    {source.officialBanners.length > 0 && <div className="dp-official-promotions">
      {source.officialBanners.slice(0, 2).map((banner) => <OfficialPromotionBanner key={banner.id} banner={banner} />)}
    </div>}
  </>;
}
