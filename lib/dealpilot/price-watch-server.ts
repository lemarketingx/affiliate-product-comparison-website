import "server-only";
import { createHash } from "node:crypto";
import type { CatalogItem } from "../aliexpress/catalog";
import { priceCents, type PriceObservation } from "./price-watch";

export function priceObservation(item: CatalogItem): PriceObservation | null {
  const sku = item.priceFields?.skuId?.trim();
  const cents = priceCents(item.price);
  if (item.currency !== "ILS" || item.priceStatus !== "current" || !sku || !cents || !item.priceObservedAt ||
      !Number.isFinite(Date.parse(item.priceObservedAt))) return null;
  const variant = createHash("sha256").update(JSON.stringify([item.id, "ILS", sku])).digest("hex").slice(0, 24);
  return { id: item.id, variant, cents, observedAt: item.priceObservedAt };
}
