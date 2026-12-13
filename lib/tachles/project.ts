// PROJECT engine glue: a preflight plan → basket lines with offers from the catalog.
// Matching is deterministic and conservative. A title that names the component is "seller_stated"
// for spec and "unknown" for compatibility: it is shown with a label and never counted as verified.
import { buildPlan, type Answers } from "../preflight/plan.ts";
import { missionChoices } from "../preflight/catalog-matches.ts";
import type { ProductType } from "../preflight/types.ts";
import { UNVERIFIED, type Line, type Offer } from "./basket.ts";

export type Listing = {
  id: string; title: string; price: string | null; currency: string | null;
  affiliateUrl: string | null; priceObservedAt?: string | null; priceStatus?: "current" | "stale" | "unknown";
};

type Matcher = { must: RegExp[]; mustNot?: RegExp[] };
/** Accessory lines by plan-item id. Only components a supplier title can name reliably. */
export const LINE_MATCHERS: Record<string, Matcher> = {
  sd: { must: [/(?:micro\s*-?\s*sd|\btf\s*card|כרטיס זיכרון)/i], mustNot: [/(?:camera|מצלמה|dash\s*cam|reader|קורא|adapter|מתאם|drone|phone holder)/i] },
  hdd: { must: [/(?:\bhdd\b|hard\s*(?:disk|drive)|דיסק קשיח)/i, /(?:surveillance|3\.5|sata|מעקב|מצלמות)/i], mustNot: [/(?:enclosure|case|docking|caddy|ssd)/i] },
  "poe-or-psu": { must: [/(?:poe\s*switch|מתג\s*poe)/i] },
  cables: { must: [/(?:cat\s*-?\s*6|cat\s*-?\s*5e|ethernet cable|כבל רשת)/i], mustNot: [/(?:adapter|מתאם|usb)/i] },
  panel: { must: [/(?:solar\s*panel|פאנל סולארי)/i], mustNot: [/(?:camera|מצלמה|charger kit for phone)/i] },
  ups: { must: [/\bmini\s*ups\b/i] },
};

export const lineMatcherFor = (itemId: string) => LINE_MATCHERS[itemId] ?? null;

export function toOffer(l: Listing): Offer {
  const price = l.price === null ? null : Number(l.price);
  return {
    id: l.id, provider: "aliexpress", title: l.title,
    price: price !== null && Number.isFinite(price) ? price : null,
    currency: l.currency, observedAt: l.priceStatus === "stale" ? null : l.priceObservedAt ?? null,
    verification: { ...UNVERIFIED, spec: "seller_stated" },
  };
}

export function offersFor(itemId: string, listings: readonly Listing[]): Offer[] {
  const m = lineMatcherFor(itemId);
  if (!m) return [];
  return listings
    .filter((l) => l.affiliateUrl && m.must.every((r) => r.test(l.title)) && !(m.mustNot ?? []).some((r) => r.test(l.title)))
    .slice(0, 6).map((l) => toOffer(l));
}

export type OfferMap = Record<string, Offer[]>;

/** Server side: every offer a plan could use, keyed by plan-item id ("main" = the type's own product). */
export function offerMap(type: ProductType, listings: readonly Listing[], types: ProductType[]): OfferMap {
  const map: OfferMap = { main: missionChoices(type.id, listings, types).slice(0, 6).map(toOffer) };
  for (const id of Object.keys(LINE_MATCHERS)) { const o = offersFor(id, listings); if (o.length) map[id] = o; }
  return map;
}

/** Pure: plan (answers applied) + offers → basket lines. The type's own product is a required first
 *  line ("main"): plan items mark it "in the box" because they describe what the purchase includes. */
export function linesFromPlan(type: ProductType, answers: Answers, offers: OfferMap): Line[] {
  const plan = buildPlan(type, answers);
  const lines: Line[] = [{ id: "main", label: type.name, status: "required", qty: 1, offers: offers.main ?? [] }];
  for (const it of plan.items)
    lines.push({ id: it.id, label: it.label, status: it.status, qty: 1, have: it.have, offers: it.status === "in_box" ? [] : offers[it.id] ?? [] });
  return lines;
}

export function projectLines(type: ProductType, answers: Answers, listings: readonly Listing[], types: ProductType[]): Line[] {
  return linesFromPlan(type, answers, offerMap(type, listings, types));
}
