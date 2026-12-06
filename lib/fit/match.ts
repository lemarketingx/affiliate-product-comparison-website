// Deterministic compatibility matcher. No AI, no network: the same title always gives the
// same answer. Three levels, never merged: verified (reliable evidence), possible (the seller
// names the exact model), unknown (not enough information; review queue only).
import { hasPartNumber } from "../preflight/accessory-fit.ts";
import { ACCESSORY_KINDS, FIT_BRANDS, FIT_MODELS, MANUFACTURER_RELATIONS, modelKey, type KindSlug } from "./reference.ts";

export type MatchLevel = "verified" | "possible" | "unknown";
export type MatchMethod = "manual" | "part_number" | "seller_title";
export type ModelMatch = { model: string; level: Exclude<MatchLevel, "unknown">; method: MatchMethod; evidence: string; source?: string; checkedAt?: string };
/** A match removed by evidence: the manufacturer excludes the model, or an admin rejected it. */
export type Refuted = { model: string; reason: string; source?: string };
export type Decision = { product_id: string; model: string; decision: "approve" | "reject"; kinds?: string[] | null; origin?: "original" | "compatible" | null; note?: string | null };
export type Classified = {
  accessory: boolean;
  kinds: KindSlug[];
  brands: string[];
  matches: ModelMatch[];
  /** Model-like mentions that could not be tied to one known model (shown to admins only). */
  unresolved: string[];
  refuted: Refuted[];
  origin: "original" | "compatible" | "unknown";
  level: MatchLevel;
};

/** Lowercase, unify "+", separators and glued variants ("S7MaxV" → "s7 maxv", "X20+" → "x20 plus"). */
export function normalizeModelText(s: string) {
  return s
    .toLowerCase()
    .replace(/[׳']/g, "'")
    .replace(/([֐-׿])([a-z0-9])/g, "$1 $2")
    .replace(/([a-z0-9])([֐-׿])/g, "$1 $2")
    .replace(/\+/g, " plus ")
    // List separators stay as a token, so a model never spans "X20 Pro / Max".
    .replace(/[/,;|()]+/g, " | ")
    .replace(/q\s*revo/g, "q revo")
    .replace(/gen\s*(\d)/g, "gen $1")
    .replace(/(\d)([a-z])/g, "$1 $2")
    .replace(/[^a-z0-9֐-׿'| ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
// Hebrew spellings of model suffixes ("S10 פלוס" is the S10+).
const HE_SUFFIX: Record<string, string> = { "פלוס": "plus", "פרו": "pro", "אולטרה": "ultra", "אולטרא": "ultra", "מקס": "max", "מאסטר": "master" };
const tokens = (s: string) => normalizeModelText(s).split(" ").filter(Boolean).map((t) => HE_SUFFIX[t] ?? t);

// Words that turn a shorter model into a different device ("S7" + "MaxV" is not an S7).
const VARIANT_WORDS = new Set(["pro", "ultra", "max", "maxv", "plus", "master", "heat", "gen", "s", "combo", "ace", "curv", "edge",
  "slim", "lite", "r", "e", "v", "x", "a", "c", "t", "b", "ae", "ce", "se", "pe", "fe", "tf", "bf", "m5", "l5", "pure", "mini", "omni", "neo", "prime", "complete"]);

// Plain English words that may follow a model name in a list ("S8 robot vacuum filter").
// Any other letters-only word after a model ("Qrevo CurvX") is treated as an unlisted variant.
const GENERIC_WORDS = new Set(["robot", "robotic", "vacuum", "vacuums", "cleaner", "cleaners", "filter", "filters", "hepa", "mop", "mops",
  "brush", "brushes", "side", "main", "roller", "bag", "bags", "dust", "accessories", "accessory", "parts", "part", "kit", "replacement",
  "spare", "series", "and", "for", "with", "cloth", "cloths", "pad", "pads", "set", "pcs", "piece", "pieces", "sweeper", "cleaning",
  "original", "compatible", "model", "models", "station", "dock", "base", "washable", "or", "the"]);

type Pattern = { key: string; brand: string; toks: string[] };
const PATTERNS: Pattern[] = FIT_MODELS.flatMap((x) =>
  [x.name, ...(x.aliases ?? [])].map((a) => ({ key: modelKey(x), brand: x.brand, toks: tokens(a) })),
).sort((a, b) => b.toks.length - a.toks.length);
const BRAND_TOKENS = FIT_BRANDS.flatMap((b) => b.aliases.map((a) => ({ brand: b.slug, toks: tokens(a) })));

const NOT_ACCESSORY = /שיניים|toothbrush|אוזני|earbuds?|טלפון|iphone|watch|שעון|סוללה|battery|מנוע|motor|חיישן|sensor|\blds\b|נוזל|תמיסת|תמיסה|detergent|liquid|cleaning solution|מטען|charger|פנס/i;
const REPLACEMENT = /חלק(?:י)?\s+חילוף|חלפים|חלופי|החלפה|להחלפה|replacement|spare|\bfor\b|עבור|תואם|מתאים|אביזר|accessor|לשואב|לרובוט|למכונת|מצורף\s+ל/i;
const DEVICE_SIGNS = /\d{3,5}\s?pa\b|יניקה|suction|lidar|ניווט|מיפוי|תחנת\s+ריקון/i;

const at = (toks: string[], pat: string[], i: number) => pat.every((p, j) => toks[i + j] === p);

/** Exact models named in the title, each assigned to the nearest brand mention before it (else after it). */
export function extractModels(title: string): { models: string[]; brands: string[]; unresolved: string[] } {
  const toks = tokens(title);
  const brandAt: { i: number; brand: string }[] = [];
  for (let i = 0; i < toks.length; i++) {
    // Hebrew prefixes glue to the brand: "לדרים", "ברובורוק", "ושיאומי".
    const bare = /^[לבהומשכ][\u05d0-\u05ea]{2,}$/.test(toks[i]) ? toks[i].slice(1) : null;
    for (const b of BRAND_TOKENS)
      if (at(toks, b.toks, i) || (bare && b.toks.length === 1 && b.toks[0] === bare)) { brandAt.push({ i, brand: b.brand }); break; }
  }
  const brands = [...new Set(brandAt.map((b) => b.brand))];
  if (!brandAt.length) return { models: [], brands, unresolved: [] };
  const used = new Array(toks.length).fill(false);
  const models = new Set<string>();
  const unresolved: string[] = [];
  for (let i = 0; i < toks.length; i++) {
    if (used[i]) continue;
    const owner = [...brandAt].reverse().find((b) => b.i <= i)?.brand ?? brandAt[0].brand;
    // Longest pattern first: "S8 Pro Ultra" before "S8".
    const hit = PATTERNS.find((p) => p.brand === owner && at(toks, p.toks, i) && !p.toks.some((_, j) => used[i + j]));
    if (!hit) {
      if (/^[a-z]{1,2}\d{1,3}$/.test(toks[i]) && FIT_MODELS.some((x) => x.brand !== owner && tokens(x.name)[0] === toks[i])) unresolved.push(toks[i]);
      continue;
    }
    const next = toks[i + hit.toks.length];
    const prev = toks[i - 1];
    // Part of a longer unknown name: "Q10 S5" is not the S5, "Qrevo S5V" is not the Qrevo.
    if ((prev && /^q\d{1,2}$/.test(prev) && /^[a-z]\d$/.test(toks[i])) ||
      (next && !hit.toks.some((t) => /\d/.test(t)) && /^[a-z]{1,2}\d/.test(next))) {
      unresolved.push(toks.slice(Math.max(0, i - 1), i + hit.toks.length + 1).join(" "));
      for (let j = 0; j < hit.toks.length; j++) used[i + j] = true;
      continue;
    }
    // A variant we do not list ("S7 Max", "Qrevo 5AE"): never fall back to the shorter model.
    if (next && (VARIANT_WORDS.has(next) || /^\d+$/.test(next) || (/^[a-z]+$/.test(next) && !GENERIC_WORDS.has(next)))) {
      // A variant we do not list ("S7 Max", "L10s Ultra Gen 3"): never fall back to the shorter model.
      unresolved.push(toks.slice(i, i + hit.toks.length + 1).join(" "));
      for (let j = 0; j <= hit.toks.length; j++) used[i + j] = true;
      continue;
    }
    models.add(hit.key);
    for (let j = 0; j < hit.toks.length; j++) used[i + j] = true;
  }
  return { models: [...models], brands, unresolved };
}

export function detectKinds(title: string): KindSlug[] {
  const found = ACCESSORY_KINDS.filter((k) => k.slug !== "maintenance_kit" && k.pattern.test(title)).map((k) => k.slug);
  const kitWord = ACCESSORY_KINDS.find((k) => k.slug === "maintenance_kit")!.pattern.test(title);
  // Three or more part kinds in one listing, or a kit of two or more: a maintenance kit (keeps its parts too).
  // "ערכת מטליות" alone is a set of mop pads, not a maintenance kit.
  if (found.length >= 3 || (kitWord && found.length >= 2)) return ["maintenance_kit", ...found];
  if (!found.length && kitWord && /אביזר|accessor|חלק|parts/i.test(title)) return ["maintenance_kit"];
  if (!found.length && /חלק(?:י)?\s+חילוף|חלפים|spare\s+parts/i.test(title)) return ["spare_part"];
  return found;
}

export function classify(input: { id: string; title: string; status?: string | null; rejectReasons?: string[] | null }, decisions: Decision[] = []): Classified {
  const title = input.title;
  const kinds = detectKinds(title);
  const strong = kinds.some((k) => ACCESSORY_KINDS.find((x) => x.slug === k)!.strong);
  const replacement = REPLACEMENT.test(title);
  const accessory = kinds.length > 0 && !NOT_ACCESSORY.test(title) && (strong || replacement) && !(DEVICE_SIGNS.test(title) && !replacement);
  const { models, brands, unresolved } = extractModels(title);
  const mine = decisions.filter((d) => d.product_id === input.id);
  const rejected = new Set(mine.filter((d) => d.decision === "reject").map((d) => d.model));
  const out = new Map<string, ModelMatch>();
  const refuted: Refuted[] = [];
  if (accessory) {
    for (const model of models) out.set(model, { model, level: "possible", method: "seller_title", evidence: "המוכר מציין את הדגם בשם המוצר" });
    // Verified only by the manufacturer's own statement: its part number (SKU) is in the listing, the listing is
    // that kind of accessory, and the manufacturer's page names the exact model. Seller words, orders and ratings
    // never verify. A model the manufacturer explicitly excludes for that part is removed.
    for (const r of MANUFACTURER_RELATIONS) {
      if (!r.kinds.some((k) => kinds.includes(k))) continue;
      const pn = r.partNumbers.find((x) => hasPartNumber(title, x));
      if (!pn) continue;
      for (const slug of r.excluded) { const key = r.brand + "/" + slug; if (out.delete(key)) refuted.push({ model: key, reason: "היצרן מציין שהחלק " + pn + " אינו מתאים לדגם", source: r.source }); }
      for (const slug of r.models) {
        const key = r.brand + "/" + slug;
        out.set(key, { model: key, level: "verified", method: "part_number", evidence: "מק״ט היצרן " + pn + " מופיע במודעה, והיצרן מציין את הדגם לחלק זה", source: r.source, checkedAt: r.checkedAt });
      }
    }
  }
  for (const d of mine) if (d.decision === "approve")
    out.set(d.model, { model: d.model, level: "verified", method: "manual", evidence: "נבדק ואושר ידנית" + (d.note ? ": " + d.note : "") });
  for (const key of rejected) if (out.delete(key)) refuted.push({ model: key, reason: "נדחה בבדיקה ידנית" });
  const approvedKinds = mine.find((d) => d.decision === "approve" && d.kinds?.length)?.kinds?.filter((k): k is KindSlug => ACCESSORY_KINDS.some((x) => x.slug === k));
  const matches = [...out.values()].sort((a, b) => (a.level === b.level ? a.model.localeCompare(b.model) : a.level === "verified" ? -1 : 1));
  const decidedOrigin = mine.find((d) => d.origin)?.origin ?? null;
  const thirdParty = (input.rejectReasons ?? []).includes("brand") || /\bfor\b|עבור|תואם|מתאים\s+ל|חלופי|replacement|compatible/i.test(title);
  return {
    accessory: accessory || matches.some((x) => x.method === "manual"),
    kinds: approvedKinds?.length ? approvedKinds : kinds,
    brands,
    matches,
    unresolved,
    refuted,
    origin: decidedOrigin ?? (thirdParty ? "compatible" : "unknown"),
    level: matches[0]?.level ?? "unknown",
  };
}
