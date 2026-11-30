/**
 * A conservative Hebrew display title for supplier-written AliExpress listings.
 * This only changes presentation. Keep raw titles for search, matching, imports
 * and audit trails. Extract features ONLY when explicitly present in the title;
 * do not invent compatibility, product models, certification or authenticity.
 */
import { cleanListingTitle } from "./listing-rules.ts";

// `use`: append "לאופניים"/"לרכיבה" or "לקמפינג" only when the title itself says so.
type Use = "bike" | "bikeWear" | "camping";
// `needBike`: the item only counts when the title is about bikes ("מנעול קפיצה"
// is a mistranslated jump starter; a car sunshade may say "משקפי שמש").
// `unless`: a more specific product the title also names (a dock with an SSD bay).
const TYPES: { label: string; match: RegExp; use?: Use; needBike?: true; unless?: RegExp }[] = [
  { label: "תג מעקב", match: /(?:Find My|מציא חכם|תג מעקב|smart[\s-]*tag|item tracker)/i },
  { label: "מצית", match: /(?:^|\s)מצית/i },
  { label: "מתנע נייד לרכב", match: /(?:\bjump[\s-]*starter\b|מתנע|בוסטר התנעה)/i },
  { label: "מארגן כבלים", match: /(?:מנהל כבלים|מארגן כבלים|מארגן חוטים|מנהל כבל|wire winder|cable organizer|cable holder)/i },
  { label: "מגן מסך", match: /(?:מגן מסך|screen protector|tempered glass)/i },
  { label: "מצלמת דרך", match: /(?:מצלמת דרך|מצלמת רכב|dash[\s-]*cam)/i },
  { label: "מארז לכונן SSD", match: /(?:(?:מארז|תיבת)[^]{0,30}?SSD|SSD\s*enclosure)/i, unless: /(?:רכזת|\bhub\b|docking|תחנת עגינה)/i },
  { label: "סוללה ניידת", match: /(?:סוללה ניידת|סוללת גיבוי|מטען נייד|power[\s-]*bank|פאוור[\s-]+בנק|בנק כוח)/i },
  // Cycling and outdoor listings (ROCKBROS, Naturehike): specific items before generic words.
  { label: "מתקן בקבוק", match: /(?:כלוב(?:י)?\s*בקבוק|מתלה בקבוק|מחזיק בקבוק|bottle cage)/i, use: "bike", needBike: true },
  { label: "בקבוק מים", match: /(?:(?:^|\s)בקבוק|water bottle)/i, use: "bike", needBike: true },
  { label: "גרביים", match: /(?:(?:^|\s)גרבי|\bsocks?\b)/i, use: "bikeWear" },
  { label: "כפפות", match: /(?:(?:^|\s)כפפות|\bgloves?\b)/i, use: "bikeWear" },
  { label: "שרוולים", match: /(?:^|\s)שרוולי/i, use: "bikeWear" },
  { label: "משקפי שמש", match: /(?:(?:^|\s)משקפי(?:ים|\s+(?:שמש|רכיבה|אופניים))|sunglasses)/i, use: "bikeWear", needBike: true },
  { label: "מסכת פנים", match: /(?:(?:^|\s)(?:מסיכת|מסכת)|בלקלבה|balaclava)/i, use: "bikeWear", needBike: true },
  { label: "כובע", match: /(?:^|\s)כובע/i, use: "bikeWear" },
  { label: "מכסה נעליים", match: /(?:מכסה נעל|shoe cover)/i, use: "bikeWear" },
  { label: "תושבת", match: /(?:(?:^|\s)תושבת|טלפון מחזיק)/i, use: "bike", needBike: true },
  { label: "משדר FM", match: /(?:משדר FM|FM transmitter)/i },
  { label: "תאורה", needBike: true, match: /(?:(?:תאור[הת]|פנס|אורות|\blight\b)[^]{0,60}?(?:אופני|\bbike\b|bicycle)|(?:אופני|\bbike\b|bicycle)[^]{0,60}?(?:תאור[הת]|פנס|אורות|\blight\b))/i, use: "bike" },
  { label: "מנעול", match: /(?:(?:^|\s)מנעול|\block\b)/i, use: "bike", needBike: true },
  { label: "פעמון", match: /(?:(?:^|\s)פעמון|\bbell\b)/i, use: "bike", needBike: true },
  { label: "ערכת כלים", match: /(?:ערכת (?:כלים|תיקון)|כלי(?:ם)? (?:רב|תיקון)|כלי תיקונים|סט (?:כלים|מפתחות)|סט כלי(?=\s|$)|multi[\s-]*tool)/i, use: "bike", needBike: true },
  { label: "פדלים", match: /(?:(?:^|\s)פדלים|\bpedals?\b)/i, use: "bike", needBike: true },
  { label: "ידיות", match: /(?:(?:^|\s)(?:ידיות|אחיזות)|\bgrips\b)/i, use: "bike", needBike: true },
  { label: "צינור פנימי", match: /(?:צינור פנימי|inner tube)/i, use: "bike", needBike: true },
  { label: "שק שינה", match: /(?:שק שינה|sleeping bag)/i },
  { label: "שק דחיסה", match: /(?:שק דחיסה|compression sack)/i },
  { label: "שק יבש", match: /(?:שק יבש|dry bag)/i },
  { label: "כלי בישול", match: /(?:כלי בישול|מחבת|קומקום|cookware)/i, use: "camping" },
  { label: "מחצלת פיקניק", match: /(?:פיקניק|picnic)/i },
  { label: "מזרן", match: /(?:(?:^|\s)מזר(?:ן|ון|נים|נית)|mattress|sleeping pad)/i, use: "camping" },
  { label: "מקלות הליכה", match: /(?:מקל(?:ות)? (?:הליכה|טרקים|טיפוס)|מוט הליכה|trekking pole)/i },
  { label: "דלי", match: /(?:(?:^|\s)דלי(?:\s|$)|\bbucket\b)/i, use: "camping" },
  { label: "גריל", match: /(?:גריל|ברביקיו|\bgrill\b)/i, use: "camping" },
  { label: "מגבת", match: /(?:(?:^|\s)מגבת|\btowel\b)/i },
  // Creator gear (Ulanzi) and 3D printing (Creality).
  { label: "חצובה", match: /(?:חצוב|טריפוד|tripod)/i, unless: /(?:פלטת שחרור|FALCAM)/i },
  { label: "חרירים למדפסת תלת־ממד", match: /(?:חריר|זרבובית|\bnozzles?\b)/i },
  { label: "מערכת שחרור מהיר", match: /(?:שחרור מהיר|quick[\s-]*release)/i },
  { label: "תאורת צילום", match: /(?:תאורת (?:וידאו|צילום|מילוי|מצלמה)|video light|fill light)/i },
  { label: "מייבש פילמנט", match: /(?:מייבש פילמנט|filament dryer)/i },
  { label: "סורק תלת־ממדי", match: /(?:סורק תלת|3D scanner)/i },
  { label: "כרטיס לכידת וידאו", match: /(?:כרטיס (?:לכידת|תפיסת|לכידה)|capture card)/i },
  { label: "כבל", match: /(?:כבל|cable|כבלי טעינה)/i },
  { label: "מטען לרכב", match: /(?:מטען לרכב|מטען רכב|car[\s-]*charger)/i },
  { label: "מטען", match: /(?:מטען|charger|טעינה מהירה)/i },
  { label: "אוזניות", match: /(?:אוזניות|earphones?|earbuds?|headphones?|headset|\bbuds\b|\bear\s*\((?:a|\d)\))/i },
  { label: "רכזת USB", match: /(?:רכזת|USB[\s-]*hub|docking station|תחנת עגינה)/i },
  { label: "עכבר", match: /(?:עכבר|\bmouse\b)/i },
  { label: "משאבת אוויר", match: /(?:משאבת אוויר|air[\s-]*inflator)/i },
  { label: "מעמד", match: /(?:מעמד|stand|holder)/i },
  { label: "כיסוי", match: /(?:כיסוי|phone case|protective case)/i },
  // Broad words last, so they never take over a more specific match above.
  { label: "מאוורר קירור", match: /(?:מצנן|מאוורר קירור|פד קירור|מערכת קירור|cooling fan)/i },
  { label: "תושבת", match: /(?:(?:^|\s)תושבת|מחזיק (?:טלפון|מצלמה)|(?:סוגר|מתקן) טלפון|\bmount\b|bracket)/i, use: "bike" },
  { label: "קורא כרטיסים", match: /(?:קורא כרטיסים|כרטיס קורא|card reader)/i, unless: /^(?:מתאם|ממיר)/ },
  { label: "מתג HDMI", match: /(?:מתג HDMI|HDMI[^]{0,20}מתג|HDMI switch)/i },
  { label: "מקלט Bluetooth", match: /(?:מקלט[^]{0,20}Bluetooth|Bluetooth[^]{0,30}(?:receiver|מקלט)|AUX מקלט)/i },
  { label: "רמקול", match: /(?:(?:^|\s)רמקול|\bspeaker\b)/i },
  { label: "מתאם", unless: /מצית/, match: /(?:(?:^|\s)(?:מתאם|ממיר)|adapter|converter|דונגל|dongle)/i },
  { label: "מיקרופון", match: /(?:מיקרופון(?!ים)|microphone|lavalier)/i },
  { label: "שעון", match: /(?:(?:^|\s)שעון|\bwatch\b)/i },
  { label: "כרית", match: /(?:(?:^|\s)כרית|pillow)/i, use: "camping" },
  { label: "כיסא", match: /(?:(?:^|\s)(?:כיסא|שרפרף)|\bchair\b|\bstool\b)/i, use: "camping" },
  { label: "תיק", match: /(?:(?:^|\s)תיק(?:י)?(?=\s|$|,)|\bbag\b|backpack|תרמיל)/i, use: "bike", unless: /(?:Samsung|iPhone|אייפון)/i },
];

const BIKE = /(?:אופני|רכיבה|\bbike\b|bicycle|cycling|\bMTB\b)/i;
const CAMPING = /(?:קמפינג|מחנאות|camping)/i;
function withUse(label: string, use: Use | undefined, title: string): string {
  if ((use === "bike" || use === "bikeWear") && BIKE.test(title)) return label + (use === "bike" ? " לאופניים" : " לרכיבה");
  if (use === "camping" && CAMPING.test(title)) return label + " לקמפינג";
  return label;
}

// Clearly stated model names, per brand where the pattern is brand-specific.
const GENERIC_MODEL = /\b(?:Nexode(?:\s+Air)?|UNO|Encok\s+[A-Z0-9/-]{2,12}|Bass\s+EP\d+[A-Z]*|Studio\s+Pro|Liberty\s+\d+\s*(?:NC|Pro)?)\b/i;
const BRAND_MODEL: Record<string, RegExp> = {
  Baseus: /\b(?:Bowie\s+[A-Z]{1,3}\d{1,2}(?:\s*AIR)?|Bass\s+(?:EP|BS)\d{1,2}\s*(?:Pro|Lite|NC)?|BC\d)\b/i,
  QCY: /\b(?:MeloBuds\s*(?:Pro|N\d{2})?|Crossky\s+[A-Z]\d{1,2}|HT\d{2}|T\d{1,2}(?=\s+ANC))\b/i,
  Ulanzi: /\b(?:MT|MA|VL|SK|TT|UA|LM|ST|SL|RT|PK|UKA|CA|D|M|A|T|F)-?\d{1,3}[A-Z]{0,3}\b/i,
  Nothing: /\b(?:CMF\s+)?(?:Buds\s*(?:Pro\s*\d|\d+\s*(?:a\b|Plus)?|Neo)|Watch\s*(?:Pro\s*\d|\d+\s*Pro)|Ear\s*\((?:a|\d)\))/i,
};

function safeShortTitle(raw: string): string {
  const cleaned = raw.replace(/[【】]/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length <= 92) return cleaned;
  const part = cleaned.slice(0, 92);
  return (part.slice(0, part.lastIndexOf(" ")) || part).trim();
}

function detectType(title: string): { label: string; use?: Use } | null {
  if (/\bGaN\b/i.test(title) && /(?:מטען|\bcharger\b)/i.test(title) &&
      !/(?:סוללת גיבוי|סוללה ניידת|פאוור בנק|בנק כוח|power[\s-]*bank|mAh|מטען לרכב|car charger|^(?:כבל|מתאם|תושבת))/i.test(title)) return { label: "מטען" };
  const bikeTitle = BIKE.test(title);
  const entry = TYPES.find((t) => t.match.test(title) && (!t.needBike || bikeTitle) && !t.unless?.test(title));
  if (!entry) return null;
  if (entry.label === "סוללה ניידת" && /^(?:כבל(?:י)?(?:\s|$)|cable\b)/i.test(title)) return { label: "כבל" };

  // A translated listing that says USB-C to USB and charger is ambiguous.
  if (entry.label === "מטען" && /(?:usb[\s-]*c|סוג\s*c).{0,30}(?:\bto\b|עד|ל[-־]).{0,12}\bUSB\b/i.test(title)) return { label: "אביזר טעינה" };
  return { label: entry.label, use: entry.use };
}

function detectProductType(title: string): string | null {
  return detectType(title)?.label ?? null;
}

export function listingProductType(rawTitle: string): string | null {
  return detectProductType(cleanListingTitle(rawTitle));
}

export function productDisplayTitle(rawTitle: string, brandName: string | null = null): string {
  const original = cleanListingTitle(rawTitle || "").trim();
  if (!original) return "מוצר בקטלוג";
  const brand = brandName?.trim() ?? "";
  const detected = detectType(original);
  // Without a recognized brand and type, do not invent an identification.
  if (!brand || !detected) return safeShortTitle(original);
  const category = detected.label;
  const nameParts: string[] = [withUse(category, detected.use, original), brand];

  // Keep only distinctive, clearly stated model names.
  const brandModel = BRAND_MODEL[brand]?.exec(original)?.[0];
  const keepCase = brand === "Baseus" || brand === "QCY";
  const model = (brandModel && keepCase ? brandModel.replace(/\s+/g, " ").trim() : undefined) ?? (brandModel ? brandModel.replace(/\s+/g, " ").toUpperCase().replace(/^CMF /, "CMF ").replace(/BUDS/, "Buds").replace(/WATCH/, "Watch").replace(/PRO/, "Pro").replace(/PLUS/, "Plus").replace(/NEO/, "Neo").replace(/EAR/, "Ear").replace(/\(A\)/, "(a)").replace(/(\d)A$/, "$1a") : undefined)
    ?? original.match(GENERIC_MODEL)?.[0];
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
