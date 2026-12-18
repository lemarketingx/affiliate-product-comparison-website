// FIT extensions (pure, deterministic): pack size and unit price, manufacturer part-number lookup,
// and "similar variants" so a visitor does not mix up S8 / S8 Plus / S8 Pro Ultra. No AI, no guessing.
import { FIT_MODELS, MANUFACTURER_RELATIONS, type FitModel } from "./reference.ts";

const UNIT_WORDS = "(?:pcs|pieces|piece|pack|packs|units|unit|sets|set|pairs|pair|יח[׳']?|יחידות|חבילות)";
const PACK_PATTERNS = [
  new RegExp(`(?<![\\d.])(\\d{1,3})\\s*[- ]?${UNIT_WORDS}(?![a-z])`, "i"),
  /(?:סט|חבילה|מארז|ערכה)\s+(?:של\s+)?(\d{1,3})(?!\d)/,
  /(?<![\w])x\s?(\d{1,3})(?![\d\w])/i,
];
/** Quantity named in a title ("6pcs", "סט של 4", "x3"); null when the title does not say. A single piece is not a pack. */
export function packQuantity(title: string): number | null {
  for (const re of PACK_PATTERNS) {
    const m = title.match(re);
    if (m) { const n = Number(m[1]); if (Number.isInteger(n) && n >= 2 && n <= 100) return n; }
  }
  return null;
}
export type UnitPrice = { qty: number; perUnit: number };
/** Price per unit, only for a priced listing whose title names the quantity. Rounded to agorot. */
export function unitPrice(price: number | null, title: string): UnitPrice | null {
  const qty = packQuantity(title);
  if (price === null || !(price > 0) || qty === null) return null;
  return { qty, perUnit: Math.round((price / qty) * 100) / 100 };
}

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
/** Manufacturer part number → the official relation(s). Exact match after removing separators; min length 5 avoids noise. */
export function partNumberLookup(q: string) {
  const n = norm(q);
  if (n.length < 5) return [];
  return MANUFACTURER_RELATIONS.filter((r) => r.partNumbers.some((p) => norm(p) === n));
}

/** Other models of the same brand whose names extend or shorten this one (S8 → S8 Plus, S8 Pro Ultra). */
export function similarVariants(m: FitModel): FitModel[] {
  const base = (x: FitModel) => x.slug.split("-")[0];
  return FIT_MODELS.filter((x) => x.brand === m.brand && x.slug !== m.slug && base(x) === base(m));
}
