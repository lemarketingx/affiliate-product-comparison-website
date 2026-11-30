import Link from "next/link";
import { ArrowUpLeft, Tag } from "lucide-react";
import { matchCampaignProducts, type CampaignProducts } from "../lib/aliexpress/promo-parse";
import type { CatalogItem } from "../lib/aliexpress/catalog";
import { formatMoney } from "../lib/dealpilot/urls";
import { productDisplayTitle } from "../lib/dealpilot/product-titles";
import { identifyListedBrand } from "../lib/dealpilot/brands";
import { freshnessLabel, priceAgeHours, PRICE_WARN_AGE_HOURS } from "../lib/catalog-store/price-view";
import ProductImage from "./product-image";

const date = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });

export function PromotionCards({ products }: { products: CatalogItem[] }) {
  return <ul className="dp-promotion-grid">
    {products.map((product) => {
      const brand = identifyListedBrand(product)?.name ?? null;
      const title = productDisplayTitle(product.title, brand);
      const fresh = freshnessLabel(product.priceObservedAt);
      const old = (priceAgeHours(product.priceObservedAt) ?? 0) > PRICE_WARN_AGE_HOURS;
      return <li key={product.id}>
        <Link className="dp-promotion-card" href={`/products/${product.id}?via=promotions`}>
          <span className="dp-promotion-media" aria-hidden="true"><ProductImage src={product.image} alt="" thumb lazy label={brand} /></span>
          <span className="dp-promotion-body">
            {brand && <small dir="auto">{brand}</small>}
            <strong dir="auto">{title}</strong>
            <span className="dp-promotion-price"><bdi>{formatMoney(product.price!, product.currency)}</bdi><small>{fresh ?? "מחיר הספק"} · {old ? "ייתכן שהשתנה" : "סופי בקופה"}</small></span>
            <span className="dp-promotion-action">לפרטי המוצר <ArrowUpLeft size={15} aria-hidden="true" /></span>
          </span>
        </Link>
      </li>;
    })}
  </ul>;
}

export async function HomePromotions({ catalog, campaigns }: { catalog: Promise<{ items: CatalogItem[] }>; campaigns: Promise<CampaignProducts[]> }) {
  const [{ items }, source] = await Promise.all([catalog, campaigns]);
  const campaign = matchCampaignProducts(source, items, Date.now()).find((entry) => entry.window === "active");
  if (!campaign) return null;
  return <section className="bl-wrap dp-promotion-home" aria-labelledby="home-promotions-title">
    <div className="bl-section-head">
      <div>
        <p className="dp-promotion-label"><Tag size={15} aria-hidden="true" /> קמפיין של AliExpress</p>
        <h2 id="home-promotions-title" dir="auto">{campaign.name}</h2>
        <p>מוצרי מותגים שמשתתפים בקמפיין. תוקף מדווח עד {date.format(new Date(campaign.endsAt!))} לפי שעון ישראל.</p>
      </div>
      <Link className="bl-more" href="/promotions">לכל המבצעים <ArrowUpLeft size={16} aria-hidden="true" /></Link>
    </div>
    <PromotionCards products={campaign.products.slice(0, 4)} />
  </section>;
}
