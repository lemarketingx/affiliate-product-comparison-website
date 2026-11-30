import { listingProductType } from "../dealpilot/product-titles.ts";
import type { ProductType } from "./types.ts";
import { detectType } from "./detect.ts";

// Reviewed listings with 65W specified in the supplier title. Recheck the
// current listing before displaying it. A listing ID is not a plug or SKU ID.
const chargers65 = [
  "1005012274502051", "1005012150674127", "1005005925834800", "1005004992957146",
  "1005012799431944", "1005004824334889", "1005009347492392", "1005007604998160",
  "1005007139274192", "1005006440696547",
];

type Listing = { id: string; title: string; affiliateUrl: string | null };

function wallCharger65(title: string): boolean {
  const watts = [...title.matchAll(/(?<![\d.])(\d+(?:\.\d+)?)\s*W\b/gi)];
  return watts.length > 0 && watts.every((match) => Number(match[1]) === 65) &&
    /(?:gan|מטען קיר|מטען מהיר)/i.test(title) &&
    !/(?:power\s*bank|פאוור בנק|סוללת גיבוי|מטען לרכב|car charger|תקע אמריקאי|\bUS plug\b|^מתאם|^כבל)/i.test(title);
}

export function chargerChoices<T extends Listing>(items: readonly T[]): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return chargers65.flatMap((id) => {
    const item = byId.get(id);
    return item?.affiliateUrl && wallCharger65(item.title) ? [item] : [];
  });
}

export function missionChoices<T extends Listing>(id: string, items: readonly T[], types: ProductType[]): T[] {
  if (id === "charger") return chargerChoices(items);
  return items.filter((item) => {
    if (!item.affiliateUrl) return false;
    if (id === "security-recorder") {
      return /(?:\b(?:NVR|DVR)\b|מקליט אבטחה)/i.test(item.title) &&
        /(?:\b(?:NVR|DVR)\s+(?:kit|recorder|system)\b|\b(?:kit|recorder|system)\s+(?:NVR|DVR)\b|\b\d+\s*CH\b|ערכת מצלמות|מערכת אבטחה)/i.test(item.title) &&
        !/(?:dash\s*cam|מצלמת דרך|מצלמת מקף|לרכב|לכידת וידאו|תפיסת וידאו|video capture|\b70mai\b)/i.test(item.title);
    }
    if (id === "powerbank") return listingProductType(item.title) === "סוללה ניידת";
    if (id === "dashcam") return /(?:dash\s*cam|מצלמת דרך|מצלמת מקף|מצלמת רכב)/i.test(item.title) &&
      !/^(?:כבל|מתאם|תושבת|מעמד|\b(?:cable|mount|holder)\b)/i.test(item.title);
    return detectType(item.title, types)?.type.id === id;
  });
}
