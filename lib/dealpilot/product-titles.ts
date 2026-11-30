/**
 * A conservative Hebrew display title for supplier-written AliExpress listings.
 * This only changes presentation. Keep raw titles for search, matching, imports
 * and audit trails. Extract features ONLY when explicitly present in the title;
 * do not invent compatibility, product models, certification or authenticity.
 */
import { cleanListingTitle } from "./listing-rules.ts";

const TYPES: { label: string; match: RegExp }[] = [
  { label: "מתנע נייד לרכב", match: /(?:\bjump[\s-]*starter\b|מתנע|בוסטר התנעה)/i },
  { label: "מארגן כבלים", match: /(?:מנהל כבלים|מארגן כבלים|מארגן חוטים|מנהל כבל|wire winder|cable organizer|cable holder)/i },
  { label: "מגן מסך", match: /(?:מגן מסך|screen protector|tempered glass)/i },
  { label: "מצלמת דרך", match: /(?:מצלמת דרך|מצלמת רכב|dash[\s-]*cam)/i },
  { label: "מארז לכונן SSD", match: /(?:מארז\s*SSD|SSD\s*enclosure)/i },
  { label: "סוללה ניידת", match: /(?:סוללה ניידת|סוללת גיבוי|מטען נייד|power[\s-]*bank|פאוור[\s-]+בנק|בנק כוח)/i },
  { label: "כבל", match: /(?:כבל|cable|כבלי טעינה)/i },
  { label: "מטען לרכב", match: /(?:מטען לרכב|מטען רכב|car[\s-]*charger)/i },
  { label: "מטען", match: /(?:מטען|charger|טעינה מהירה)/i },
  { label: "אוזניות", match: /(?:אוזניות|earphones?|earbuds?|headphones?|headset)/i },
  { label: "רכזת USB", match: /(?:רכזת|USB[\s-]*hub|docking station|תחנת עגינה)/i },
  { label: "עכבר", match: /(?:עכבר|\bmouse\b)/i },
  { label: "משאבת אוויר", match: /(?:משאבת אוויר|air[\s-]*inflator)/i },
  { label: "מעמד", match: /(?:מעמד|stand|holder)/i },
  { label: "כיסוי", match: /(?:כיסוי|phone case|protective case)/i },
];

function safeShortTitle(raw: string): string {
  const cleaned = raw.replace(/[【】]/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length <= 92) return cleaned;
  const part = cleaned.slice(0, 92);
  return (part.slice(0, part.lastIndexOf(" ")) || part).trim();
}

function detectProductType(title: string): string | null {
  if (/\bGaN\b/i.test(title) && /(?:מטען|\bcharger\b)/i.test(title) &&
      !/(?:סוללת גיבוי|סוללה ניידת|פאוור בנק|בנק כוח|power[\s-]*bank|mAh|מטען לרכב|car charger|^(?:כבל|מתאם|תושבת))/i.test(title)) return "מטען";
  const type = TYPES.find((entry) => entry.match.test(title))?.label ?? null;
  if (type === "סוללה ניידת" && /^(?:כבל(?:י)?(?:\s|$)|cable\b)/i.test(title)) return "כבל";

  // A translated listing that says USB-C to USB and charger is ambiguous.
  if (type === "מטען" && /(?:usb[\s-]*c|סוג\s*c).{0,30}(?:\bto\b|עד|ל[-־]).{0,12}\bUSB\b/i.test(title)) return "אביזר טעינה";
  return type;
}

export function listingProductType(rawTitle: string): string | null {
  return detectProductType(cleanListingTitle(rawTitle));
}

export function productDisplayTitle(rawTitle: string, brandName: string | null = null): string {
  const original = cleanListingTitle(rawTitle || "").trim();
  if (!original) return "מוצר בקטלוג";
  const brand = brandName?.trim() ?? "";
  const category = detectProductType(original);
  // Without a recognized brand and type, do not invent an identification.
  if (!brand || !category) return safeShortTitle(original);
  const nameParts: string[] = [category, brand];

  // Keep only distinctive, clearly stated model names.
  const model = original.match(/\b(?:Nexode(?:\s+Air)?|UNO|Encok\s+[A-Z0-9/-]{2,12}|Bass\s+EP\d+[A-Z]*|Studio\s+Pro|Liberty\s+\d+\s*(?:NC|Pro)?)\b/i)?.[0];
  if (model && !nameParts.some((p) => p.toLowerCase() === model.toLowerCase())) nameParts.push(model);

  const addSpecs = ["כבל", "מטען", "מטען לרכב", "אביזר טעינה", "סוללה ניידת", "רכזת USB", "מארז לכונן SSD", "אוזניות", "עכבר"].includes(category);
  if (addSpecs) {
    const usbC = /(?:\bUSB[\s-]*C\b|\bType[\s-]*C\b|סוג\s*C\b)/i.test(original);
    const pairText = original.replace(/\b(?:USB[\s-]*C|Type[\s-]*C)\b/gi, "USBC");
    const twoUsbC = /USBC.{0,18}(?:\bto\b|ל[-־ ]?|עד)\s*USBC/i.test(pairText);
    if (category === "כבל" && twoUsbC) nameParts.push("USB-C ל־USB-C");
    else if (usbC && category !== "רכזת USB") nameParts.push("USB-C");
    const wattages = [...original.matchAll(/(?:^|[^\d.,])(\d+(?:[.,]\d+)?)\s*W\b/gi)].map((m) => Number(m[1].replace(",", ".")));
    const uniqueWattages = [...new Set(wattages)].filter((w) => w > 0 && w <= 300);
    if (uniqueWattages.length === 1 && ["כבל", "מטען", "מטען לרכב", "אביזר טעינה", "סוללה ניידת"].includes(category)) nameParts.push(uniqueWattages[0] + "W");
    if (category === "סוללה ניידת") {
      const capacities = [...original.matchAll(/\b(\d+(?:,\d{3})*)\s*mAh\b/gi)].map((m) => Number(m[1].replaceAll(",", "")));
      const uniqueCapacities = [...new Set(capacities)];
      if (uniqueCapacities.length === 1 && uniqueCapacities[0] >= 1000 && uniqueCapacities[0] <= 999999) {
        nameParts.push(uniqueCapacities[0].toLocaleString("en-US") + "mAh");
      }
    }
    if (["עכבר", "אוזניות"].includes(category) && /(?:אלחוטי|אלחוטיות|wireless)/i.test(original)) nameParts.push("אלחוטי");
    if (category === "עכבר") {
      const dpi = original.match(/\b(\d{3,5})\s*DPI\b/i);
      if (dpi) nameParts.push(Number(dpi[1]).toLocaleString("en-US") + "DPI");
    }
    if (category === "אוזניות" && /\bANC\b/i.test(original)) nameParts.push("ANC");
  }

  // Do not turn source marketing claims into independently verified recommendations.
  return nameParts.join(" ");
}
