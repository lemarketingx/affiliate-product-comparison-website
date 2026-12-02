// Original manufacturer references only; third-party listings are not verified.
export type AccessoryGroup = {brand:string; models:string[]; accessory:string; query:string; source:string; partNumber:string; checkedAt:string};
export const accessoryGroups: AccessoryGroup[] = [
  {
    "brand": "Roborock",
    "models": [
      "S7",
      "S8",
      "S8+",
      "S8 Pro Ultra",
      "S7 Max Ultra"
    ],
    "accessory": "פילטר רחיץ",
    "query": "washable filter",
    "source": "https://us.roborock.com/a/shop/products/roborock-washable-filter-x2-for-roborock-s7-series",
    "partNumber": "",
    "checkedAt": "2026-12-02"
  },
  {
    "brand": "Roborock",
    "models": [
      "S7",
      "S7+",
      "S7 MaxV",
      "S7 MaxV Plus",
      "S7 MaxV Ultra",
      "S8",
      "S8+",
      "S7 Max Ultra"
    ],
    "accessory": "מטלית שטיפה",
    "query": "mop cloth",
    "source": "https://us.roborock.com/pages/roborock-store",
    "partNumber": "",
    "checkedAt": "2026-12-02"
  },
  {
    "brand": "Dreame",
    "models": [
      "L10s Ultra"
    ],
    "accessory": "ערכת תחזוקה",
    "query": "accessory cleaning kit",
    "source": "https://www.dreametech.com/products/accessory-kit-for-dreamebot-l10s-ultra",
    "partNumber": "",
    "checkedAt": "2026-12-02"
  },
  {
    "brand": "Dreame",
    "models": [
      "L40s Ultra AE",
      "L40s Ultra CE",
      "L10s Ultra Gen 2"
    ],
    "accessory": "ערכת תחזוקה",
    "query": "accessory cleaning kit",
    "source": "https://www.dreametech.com/products/x30-ultra-accessory-kit",
    "partNumber": "",
    "checkedAt": "2026-12-02"
  },
  {
    "brand": "Xiaomi",
    "models": [
      "S10",
      "S12",
      "T12",
      "X20",
      "S40 Pro"
    ],
    "accessory": "פילטר",
    "query": "replacement filter",
    "source": "https://www.mi.com/my/product/xiaomi-robot-vacuum-s10-accessories/specs/",
    "partNumber": "B106GL-LW",
    "checkedAt": "2026-12-02"
  },
  {
    "brand": "Xiaomi",
    "models": [
      "S10",
      "S12",
      "T12"
    ],
    "accessory": "מטלית שטיפה",
    "query": "mop pad",
    "source": "https://www.mi.com/my/product/xiaomi-robot-vacuum-s10-accessories/specs/",
    // "B106GL" is the S10 device model code (mi.com specs), not a part number: it matched every S10 listing.
    "partNumber": "",
    "checkedAt": "2026-12-02"
  },
  {
    "brand": "Xiaomi",
    "models": [
      "S10",
      "S12",
      "X20",
      "S40C"
    ],
    "accessory": "מברשת ראשית",
    "query": "main brush",
    "source": "https://www.mi.com/my/product/xiaomi-robot-vacuum-s10-accessories/specs/",
    "partNumber": "B106GL-ZX",
    "checkedAt": "2026-12-02"
  },
  {
    "brand": "Xiaomi",
    "models": [
      "S10",
      "E10",
      "S12",
      "E12",
      "X20",
      "S20"
    ],
    "accessory": "מברשת צד",
    "query": "side brush",
    "source": "https://www.mi.com/my/product/xiaomi-robot-vacuum-s10-accessories/specs/",
    "partNumber": "B106GL-BX",
    "checkedAt": "2026-12-02"
  },
  {
    "brand": "Xiaomi",
    "models": [
      "S10",
      "S12"
    ],
    "accessory": "מכסה מברשת",
    "query": "brush cover",
    "source": "https://www.mi.com/my/product/xiaomi-robot-vacuum-s10-accessories/specs/",
    "partNumber": "B106GL-ZSZ",
    "checkedAt": "2026-12-02"
  }
];
const normalize = (value:string) => value.trim().replace(/\s+/g," ").toLowerCase();
export function fitDevices() {
  return Array.from(new Map(accessoryGroups.flatMap(g=>g.models.map(model=>({brand:g.brand,model,id:g.brand+":"+model}))).map(d=>[d.id,d])).values());
}
export function findAccessories(brand:string,model:string) {
 return accessoryGroups.filter(g=>normalize(g.brand)===normalize(brand)&&g.models.some(m=>normalize(m)===normalize(model))).map(g=>({brand:g.brand,model:model.trim(),accessory:g.accessory,query:g.query,search:[g.brand,model.trim(),g.query].join(" "),source:g.source,partNumber:g.partNumber,checkedAt:g.checkedAt,listingVerified:false as const}));
}
// Exact part tokens are candidate evidence, not confirmation of authenticity or SKU.
/** Device model codes (from manufacturer spec pages). A listing naming the device is not a part match. */
export const deviceModelCodes: readonly string[] = ["B106GL"];
export function hasPartNumber(title:string,part:string):boolean {
 if(!part || !/^[A-Z0-9-]+$/i.test(part)) return false;
 if (deviceModelCodes.some(code => code.toLowerCase() === part.toLowerCase())) return false;
 return new RegExp("(?:^|[^A-Z0-9-])"+part+"(?:$|[^A-Z0-9-])","i").test(title);
}

/** Narrow maintenance-only evidence. A model identifier alone never establishes accessory type. */
export function matchesAccessoryKind(title:string, query:string):boolean {
 if (/(?:חיישן|sensor|\bLDS\b|סוללה|battery|motor|מנוע|PCB|נוזל|liquid)/i.test(title)) return false;
 const patterns:Record<string,RegExp> = {
 "replacement filter": /פילטר|מסנ[ןת]|\bfilter\b/i,
 "washable filter": /פילטר|מסנ[ןת]|\bfilter\b/i,
 "mop pad": /מטלית|מטליות|רפיד|\bmop\b/i,
 "mop cloth": /מטלית|מטליות|רפיד|\bmop\b/i,
 "main brush": /מברשת ראשית|מברשת גליל|main brush|roller brush/i,
 "side brush": /מברשת צד|side brush/i,
 "brush cover": /מכסה מברשת|כיסוי מברשת|brush cover/i,
 "accessory cleaning kit": /ערכת|\bkit\b/i
 };
 if (query !== "brush cover" && /מכסה|כיסוי|cover|holder|מחזיק/i.test(title)) return false;
 return patterns[query]?.test(title) ?? false;
}
/** Whether a reviewed listing is the manufacturer's own part or a third-party part. */
export type ListingOrigin = "original" | "compatible";
export type ReviewedListing = {
  /** The exact variant the provider prices. Price and approval are valid only while the stored sku_id equals this. */
  skuId: string;
  brand: string;
  /** Exact model names from accessoryGroups. One review per model: approving S8 never approves S8 Pro Ultra. */
  model: string;
  /** Accessory kind (accessoryGroups.query) this SKU was checked against. */
  query: string;
  origin: ListingOrigin;
  /** The variant name as the seller shows it (e.g. "Main brush x1"). Shown next to the price:
   * the affiliate link opens the listing, not necessarily this variant. */
  variantLabel: string;
  reviewedAt: string;
  /** What was checked, e.g. "SKU name 'Main brush x1' + model list in seller photos". */
  evidence: string;
};

/** Only explicitly reviewed listing IDs may bypass the brand requirement.
 * Empty by design until seller SKU, model, accessory type and live link are checked.
 * Do not infer review from a title, sales count, or manufacturer reference.
 * Add entries only through a reviewed pull request; tests enforce the shape. */
export const reviewedCompatibleListings: Readonly<Record<string, readonly ReviewedListing[]>> = {};

function validReview(r: ReviewedListing, title: string, skuId: string | null | undefined): boolean {
  return !!skuId && r.skuId === skuId &&
    findAccessories(r.brand, r.model).some(a => a.search === [r.brand, r.model, r.query].join(" ")) &&
    matchesAccessoryKind(title, r.query);
}

/** Variant name for the reviewed SKU of a listing, when the stored price belongs to it. */
export function reviewedVariantLabel(id: string, skuId: string | null | undefined, reviews = reviewedCompatibleListings): string | null {
  return (skuId && reviews[id]?.find(r => r.skuId === skuId)?.variantLabel) || null;
}

/** Brand-gate exception for a reviewed maintenance accessory. Requires the reviewed SKU. */
export function isReviewedCompatibleListing(id: string, title: string, skuId: string | null | undefined, reviews = reviewedCompatibleListings): boolean {
  return (reviews[id] ?? []).some(r => validReview(r, title, skuId));
}

type OfferCandidate = {
  id: string; title: string; affiliateUrl: string | null; price: string | null; currency: string | null;
  priceStatus?: "current" | "stale" | "unknown"; priceFields?: { skuId: string | null } | null;
};
export type VerifiedOffer<T> = { item: T; review: ReviewedListing };

/** Purchase options shown in FIT: an explicit review for this exact model and accessory kind,
 * the reviewed SKU is the one the stored price belongs to, a current ILS price and an affiliate link.
 * No text matching stands in for a review, and part numbers are not required. */
export function verifiedOffers<T extends OfferCandidate>(brand: string, model: string, query: string, items: readonly T[], reviews = reviewedCompatibleListings): VerifiedOffer<T>[] {
  const out: VerifiedOffer<T>[] = [];
  for (const item of items) {
    const skuId = item.priceFields?.skuId ?? null;
    const review = (reviews[item.id] ?? []).find(r =>
      normalize(r.brand) === normalize(brand) && normalize(r.model) === normalize(model) && r.query === query &&
      validReview(r, item.title, skuId));
    if (!review || !item.affiliateUrl || item.price === null || item.currency !== "ILS") continue;
    if (item.priceStatus !== undefined && item.priceStatus !== "current") continue;
    out.push({ item, review });
  }
  return out;
}

/** Launch gate per model: at least `min` verified purchase options across its accessories. */
export function modelReadiness<T extends OfferCandidate>(items: readonly T[], min = 2, reviews = reviewedCompatibleListings) {
  return fitDevices().map(d => {
    const offers = findAccessories(d.brand, d.model).flatMap(a => verifiedOffers(d.brand, d.model, a.query, items, reviews));
    return { ...d, offers: offers.length, ready: offers.length >= min };
  });
}
