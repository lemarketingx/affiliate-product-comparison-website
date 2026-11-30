import { identifyListedBrand } from "../../lib/dealpilot/brands";
import { productDisplayTitle } from "../../lib/dealpilot/product-titles";
import { formatMoney } from "../../lib/dealpilot/urls";
import type { CatalogItem } from "../../lib/aliexpress/catalog";

export type PlanOffer = { id: string; name: string; price: string | null; sourceTitle: string };

export function planOffer(item: CatalogItem): PlanOffer {
  return {
    id: item.id,
    sourceTitle: item.title,
    name: productDisplayTitle(item.title, identifyListedBrand(item)?.name ?? null),
    price: item.price ? formatMoney(item.price, item.currency) : null,
  };
}
