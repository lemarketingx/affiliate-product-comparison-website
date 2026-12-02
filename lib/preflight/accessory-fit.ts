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
    "partNumber": "B106GL",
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
 return accessoryGroups.filter(g=>normalize(g.brand)===normalize(brand)&&g.models.some(m=>normalize(m)===normalize(model))).map(g=>({brand:g.brand,model:model.trim(),accessory:g.accessory,search:[g.brand,model.trim(),g.query].join(" "),source:g.source,partNumber:g.partNumber,checkedAt:g.checkedAt,listingVerified:false as const}));
}
// Exact part tokens are candidate evidence, not confirmation of authenticity or SKU.
export function hasPartNumber(title:string,part:string):boolean {
 if(!part || !/^[A-Z0-9-]+$/i.test(part)) return false;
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
/** Only explicitly reviewed listing IDs may bypass the brand requirement.
 * Empty by design until seller SKU, model, accessory type and live link are checked.
 * Do not infer review from a title, sales count, or manufacturer reference. */
export const reviewedCompatibleListings: Readonly<Record<string, readonly {brand:string;model:string;query:string}[]>> = {};
export function isReviewedCompatibleListing(id:string,title:string):boolean {
 return (reviewedCompatibleListings[id] ?? []).some(r =>
   findAccessories(r.brand,r.model).some(a=>a.search === [r.brand,r.model,r.query].join(" ")) &&
   matchesAccessoryKind(title,r.query));
}
