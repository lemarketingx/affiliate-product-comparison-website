// TACHLES FIT reference data: device types, brands, exact models, accessory kinds and
// manufacturer relations. Versioned in code so every change is reviewed and tested.
// A model listed here is a device name only; it never implies that any listing fits it.
import { accessoryGroups } from "../preflight/accessory-fit.ts";
import { OFFICIAL_EVIDENCE } from "./evidence.ts";

export type DeviceType = { slug: string; label: string; plural: string };
export type FitBrand = { slug: string; name: string; he: string; device: string; aliases: string[] };
export type FitModel = { slug: string; brand: string; name: string; aliases?: string[] };
export type AccessoryKind = { slug: KindSlug; label: string; plural: string; pattern: RegExp; strong: boolean };
export type KindSlug = "filter" | "main_brush" | "side_brush" | "mop" | "dust_bag" | "maintenance_kit" | "spare_part";

export const DEVICE_TYPES: DeviceType[] = [{ slug: "robot-vacuum", label: "שואב רובוטי", plural: "שואבים רובוטיים" }];

export const FIT_BRANDS: FitBrand[] = [
  { slug: "roborock", name: "Roborock", he: "רובורוק", device: "robot-vacuum", aliases: ["roborock", "רובורוק"] },
  { slug: "dreame", name: "Dreame", he: "דרימי", device: "robot-vacuum", aliases: ["dreame", "dreamebot", "דרימי", "דרים"] },
  { slug: "xiaomi", name: "Xiaomi", he: "שיאומי", device: "robot-vacuum", aliases: ["xiaomi", "mijia", "שיאומי", "מיג'יה", "מיג׳יה"] },
];

const m = (brand: string, names: string[]): FitModel[] => names.map((name) => ({ brand, name, slug: modelSlug(name) }));
export function modelSlug(name: string) {
  return name.toLowerCase().replace(/\+/g, "-plus").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// Exact model names as manufacturers sell them. "+" and "Plus" are the same device.
export const FIT_MODELS: FitModel[] = [
  ...m("roborock", ["S5", "S5 Max", "S6", "S6 MaxV", "S6 Pure", "S7", "S7+", "S7 MaxV", "S7 MaxV+", "S7 MaxV Ultra", "S7 Pro Ultra",
    "S7 Max Ultra", "S8", "S8+", "S8 Pro Ultra", "S8 MaxV Ultra", "Q5", "Q5+", "Q5 Pro", "Q7", "Q7+", "Q7 Max", "Q8 Max", "Q10 S5", "Q10 S5+", "Q10 X5", "Q10 X5+",
    "Q Revo", "Q Revo S", "Q Revo MaxV", "Q Revo Pro", "Saros 10", "Saros 10R", "T7S", "T7S Plus"]),
  ...m("dreame", ["D9", "D9 Max", "D10 Plus", "L10 Ultra", "L10s Ultra", "L10s Ultra Gen 2", "L10s Pro Ultra Heat", "L10s Pro",
    "L20 Ultra", "L30 Ultra", "L40 Ultra", "L40s Ultra", "L40s Ultra AE", "L40s Ultra CE", "L40s Pro Ultra", "L50 Ultra", "L50 Pro Ultra",
    "X30 Ultra", "X40 Ultra", "X40 Pro", "X50 Ultra", "X50 Master"]),
  ...m("xiaomi", ["S10", "S10+", "S12", "S20", "S20+", "S40 Pro", "S40C", "E10", "E12", "T12", "X10", "X10+", "X20", "X20+",
    "X20 Max", "X20 Pro", "M30S", "M30 Pro"]),
];

// Ordered: the first kind that matches is not exclusive; a listing can carry several kinds.
export const ACCESSORY_KINDS: AccessoryKind[] = [
  { slug: "filter", label: "פילטר", plural: "פילטרים", strong: true, pattern: /פילטר|מסנ[ןנת]|\bhepa\b|\bfilters?\b/i },
  { slug: "main_brush", label: "מברשת ראשית", plural: "מברשות ראשיות", strong: true,
    pattern: /מברש\S*\s+(?:\S+\s+)?ראשי|מברש\S*\s+(?:גליל|גלגלת|רולר)|main\s+brush|roller\s+brush|rolling\s+brush|tri\s?cut|טריקוט|טריקאט/i },
  { slug: "side_brush", label: "מברשת צד", plural: "מברשות צד", strong: true, pattern: /מברש\S*\s+(?:צד|צדית|צדדית|צדיות|צדדיות)|side\s+brush/i },
  { slug: "mop", label: "מטלית שטיפה", plural: "מטליות שטיפה", strong: false, pattern: /מטלי|מגב(?:ים|ות|ת)?(?![֐-׿])|מגבות|סמרטוט|רפידות?\s+(?:שטיפה|סמרטוט|ניגוב)|\bmop\s*(?:pads?|cloths?)\b/i },
  { slug: "dust_bag", label: "שקית אבק", plural: "שקיות אבק", strong: true, pattern: /שקי(?:ת|ות)?\s+(?:אבק|איסוף)|תיק(?:י)?\s+אבק|\bdust\s+bags?\b|שקיות/i },
  { slug: "maintenance_kit", label: "ערכת תחזוקה", plural: "ערכות תחזוקה", strong: true, pattern: /ערכ(?:ה|ת)|\bkit\b/i },
  { slug: "spare_part", label: "חלק חילוף", plural: "חלקי חילוף", strong: true, pattern: /מכסה\s+מברשת|מיכל\s+(?:מים|אבק)|קופס(?:ת|ה)\s+(?:איסוף\s+)?(?:ה)?אבק|פח\s+(?:ה)?אבק|גלגל|brush\s+cover|water\s+tank|dust\s+(?:box|bin)|\bwheel\b/i },
];
export const KIND_BY_SLUG = new Map(ACCESSORY_KINDS.map((k) => [k.slug, k]));
const KIND_LABEL = Object.fromEntries(ACCESSORY_KINDS.map((k) => [k.slug, k.label])) as Record<KindSlug, string>;
export const isKind = (s: string): s is KindSlug => KIND_BY_SLUG.has(s as KindSlug);

export const brandBySlug = (slug: string) => FIT_BRANDS.find((b) => b.slug === slug) ?? null;
export const modelsOf = (brand: string) => FIT_MODELS.filter((x) => x.brand === brand);
export const findModel = (brand: string, slug: string) => FIT_MODELS.find((x) => x.brand === brand && x.slug === slug) ?? null;
/** Stable key used in the database and analytics: "<brand>/<model-slug>". */
export const modelKey = (x: Pick<FitModel, "brand" | "slug">) => x.brand + "/" + x.slug;
export const modelByKey = (key: string) => FIT_MODELS.find((x) => modelKey(x) === key) ?? null;
/** Click page for a FIT purchase, the same for AliExpress and KSP (the provider column tells them apart):
 *  /go/fit/<brand>/<model>/<kind>; only known reference values are kept, anything else is dropped. */
export function fitClickPage(model: string | null, kind: string | null) {
  if (!model || !modelByKey(model)) return "/go/fit";
  return "/go/fit/" + model + (kind && isKind(kind) ? "/" + kind : "");
}
export const modelLabel = (x: FitModel) => (brandBySlug(x.brand)?.name ?? x.brand) + " " + x.name;

/** Manufacturer statements: the manufacturer's own page sells this accessory for exactly these models. */
export type ManufacturerRelation = {
  id: string; brand: string; models: string[]; excluded: string[]; kind: KindSlug; kinds: KindSlug[]; accessory: string;
  partNumber: string; partNumbers: string[]; source: string; sourceName: string; quote: string; checkedAt: string;
};
const ACCESSORY_TO_KIND: Record<string, KindSlug> = {
  "פילטר רחיץ": "filter", "פילטר": "filter", "מטלית שטיפה": "mop", "ערכת תחזוקה": "maintenance_kit",
  "מברשת ראשית": "main_brush", "מברשת צד": "side_brush", "מכסה מברשת": "spare_part",
};
const KIND_PRIORITY: KindSlug[] = ["maintenance_kit", "filter", "main_brush", "side_brush", "mop", "dust_bag", "spare_part"];
export const MANUFACTURER_RELATIONS: ManufacturerRelation[] = [
  ...accessoryGroups.flatMap((g) => {
    const kind = ACCESSORY_TO_KIND[g.accessory];
    const brand = FIT_BRANDS.find((b) => b.name === g.brand)?.slug;
    if (!kind || !brand) return [];
    return [{ id: brand + ":" + (g.partNumber || g.source), brand, models: g.models.map(modelSlug), excluded: [], kind, kinds: [kind], accessory: g.accessory,
      partNumber: g.partNumber, partNumbers: g.partNumber ? [g.partNumber] : [], source: g.source, sourceName: g.brand + " official page", quote: "", checkedAt: g.checkedAt }];
  }),
  ...OFFICIAL_EVIDENCE.map((e) => {
    const kind = KIND_PRIORITY.find((k) => e.kinds.includes(k))!;
    return { id: e.id, brand: e.brand, models: e.models.map((m) => m.split("/")[1]), excluded: e.excluded.map((m) => m.split("/")[1]), kind, kinds: e.kinds,
      accessory: KIND_LABEL[kind], partNumber: e.partNumbers[0] ?? "", partNumbers: e.partNumbers, source: e.url, sourceName: e.source, quote: e.quote, checkedAt: e.checkedAt };
  }),
];
export const relationsFor = (brand: string, model: string) => MANUFACTURER_RELATIONS.filter((r) => r.brand === brand && r.models.includes(model));
