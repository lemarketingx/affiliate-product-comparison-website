import type { PublicPromotions } from "./banners";
import type { CatalogItem } from "./catalog";
import { campaignPurchaseLink, campaignSourceLink, campaignWindow, freshCampaignSnapshot } from "./promo-parse";
import { identifyListedBrand } from "../dealpilot/brands";
import { productDisplayTitle } from "../dealpilot/product-titles";

export type PromotionCard = {
  id: string;
  title: string;
  image: string | null;
  price: string;
  currency: string;
  observedAt: string;
  href: string;
  kind: "catalog" | "affiliate" | "source";
};

export function catalogPromotionCard(item: CatalogItem): PromotionCard | null {
  if (!item.price || item.currency !== "ILS" || !item.priceObservedAt) return null;
  return {
    id: item.id, title: productDisplayTitle(item.title, identifyListedBrand(item)?.name ?? null), image: item.image,
    price: item.price, currency: item.currency, observedAt: item.priceObservedAt,
    href: `/products/${item.id}?via=promotions`, kind: "catalog",
  };
}

export function promotionView(snapshot: PublicPromotions, items: CatalogItem[], now = Date.now()) {
  const { checkedAt } = snapshot;
  const catalog = new Map(items.map((item) => [item.id, item]));
  const campaigns = checkedAt && freshCampaignSnapshot(checkedAt, now) ? snapshot.campaigns.flatMap((campaign) => {
    const window = campaignWindow(campaign, now);
    if (!window) return [];
    const products = campaign.products.flatMap((product): PromotionCard[] => {
      const item = catalog.get(product.id);
      if (item) {
        const card = catalogPromotionCard(item);
        return card ? [card] : [];
      }
      if (!product.quote || !campaignSourceLink(product)) return [];
      const affiliate = Boolean(campaignPurchaseLink(product));
      return [{
        id: product.id, title: product.title, image: product.image, price: product.quote.amount,
        currency: product.quote.currency, observedAt: checkedAt,
        href: `/go/promotion/${product.id}${affiliate ? "" : "?link=source"}`, kind: affiliate ? "affiliate" : "source",
      }];
    });
    return products.length ? [{ ...campaign, window, products }] : [];
  }) : [];
  const active = campaigns.filter(({ window }) => window === "active");
  const seen = new Set(active.flatMap(({ products }) => products.map(({ id }) => id)));
  const selections: PromotionCard[] = [];
  // Take one item per source in each pass so long lists don't crowd out other campaigns.
  const lists = campaigns.filter(({ window }) => window === "selection").map(({ products }) => products);
  const longest = Math.max(0, ...lists.map((products) => products.length));
  for (let index = 0; index < longest && selections.length < 24; index++) {
    for (const products of lists) {
      const product = products[index];
      if (!product || seen.has(product.id)) continue;
      seen.add(product.id);
      selections.push(product);
      if (selections.length === 24) break;
    }
  }
  return { active, selections };
}
