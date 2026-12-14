// TACHLES unified intent router. Pure and deterministic: no AI, no network, no database.
// One free-text entry point → the engine that can answer it. An engine that is not built yet is
// never offered: the route degrades to catalog search and says so (`degraded`).
import { containsPhrase, normalize, tokens } from "../preflight/text.ts";
import { matchNeed } from "../preflight/match.ts";
import { visibleTypes } from "../preflight/index.ts";
import type { ProductType } from "../preflight/types.ts";
import { ACCESSORY_KINDS, modelByKey, type KindSlug } from "../fit/reference.ts";
import { fitSearchOptions } from "../fit/model-search.ts";
import { modelPath } from "../fit/content.ts";

export type Intent =
  | "find_product" | "solve_problem" | "plan_project" | "find_accessory"
  | "check_purchase" | "find_alternative" | "maintain_product" | "unknown";
export type Engine = "catalog" | "project" | "fit" | "check" | "home";
export type Confidence = "high" | "medium" | "low";

/** Which engines can answer today. Flip a flag only when the engine works with real data. */
export const ENGINE_READY: Record<Engine, boolean> = { catalog: true, project: true, fit: true, check: true, home: true };

export type Route = {
  intent: Intent;
  engine: Engine;
  /** Where the visitor lands. Always an existing URL. */
  href: string;
  confidence: Confidence;
  /** Plain reasons, shown to the visitor so the routing is never a black box. */
  reasons: string[];
  /** The engine the intent really wants, when it is not built yet. */
  degradedFrom?: Engine;
};

export type RouteResult = Route & {
  budgetIls: number | null;
  typeId: string | null;
  fitModel: string | null;
  fitKind: KindSlug | null;
  secondary: Route[];
};

const CHECK = ["כדאי", "שווה לקנות", "שווה את", "לפני שאני קונה", "לפני קנייה", "לפני רכישה", "להזמין מחו״ל או", "בארץ או", "באליאקספרס או", "מומלץ לקנות", "בדיקת כדאיות", "עלות כוללת", "מחיר טוב", "מחיר הוגן", "משתלם", "זה יקר", "מחיר סביר"];
const MISSING = ["מה חסר", "חסר לי", "מה עוד צריך", "מה לא קניתי"];
const HOME = ["שיש לי בבית", "הבית שלי", "המוצרים שלי", "לשמור את המוצרים", "אחריות של המוצרים", "מעקב אחרי המוצרים", "ציוד שיש לי"];
const ALTERNATIVE = ["חלופה", "חלופות", "תחליף", "במקום", "דומה ל", "זול יותר מ", "אלטרנטיבה"];
const MAINTAIN = ["תחזוקה", "לתחזק", "כל כמה זמן", "להחליף מסנן", "לנקות", "ניקוי", "תחזוקת"];
const BUILD = ["אני רוצה להתקין", "להתקין", "לבנות", "להקים", "להפוך", "לשדרג", "לתכנן", "מערכת", "פרויקט", "ציוד לפרויקט", "מה צריך", "מה צריך כדי", "רשימת ציוד"];
const PROBLEM = ["בעיה", "לא עובד", "בלי חשמל", "אין חשמל", "אין אינטרנט", "בלי אינטרנט", "איך אפשר", "איך פותרים", "רוצה לפתור"];
const ACCESSORY_WORDS = ["חלק חילוף", "חלקי חילוף", "אביזר", "אביזרים", "מתכלה", "מתכלים", "תואם", "מתאים ל", "מק״ט", "מקט"];
const DEVICE = ["שואב", "שואבים", "שואב רובוטי", "רובוט", "רובורוק", "roborock", "dreame", "דרימי", "xiaomi", "שיאומי"];
const isVariantToken = (t: string) => /^[a-z0-9]+$/.test(t);

/** "2,000 ₪", "תקציב של 2000", "עד 1500 שקל". Returns whole shekels, or null. */
export function extractBudget(text: string): number | null {
  const t = text.replace(/(\d),(\d{3})/g, "$1$2");
  const m = /(?:תקציב(?:\s+(?:של|עד))?|עד|ב-?|במחיר\s+של)\s*(\d{2,6})\s*(?:₪|שקל|שקלים|ש״ח|שח|ש"ח)?|(\d{2,6})\s*(?:₪|שקל|שקלים|ש״ח|שח|ש"ח)/u.exec(t);
  const n = m ? Number(m[1] ?? m[2]) : NaN;
  return Number.isFinite(n) && n >= 50 && n <= 500000 ? n : null;
}

const hasAny = (q: string, cues: string[]) => cues.filter((c) => containsPhrase(q, c));

/** Longest FIT model named in the text, as whole tokens. A trailing latin/number token
 *  (S8 MaxV, Q Revo 5AE) means a variant we may not list, so it is not resolved. */
export function findFitModel(query: string): { key: string | null; ambiguous: boolean } {
  const q = " " + normalize(query.replace(/\+/g, " plus ")).replace(/\s+/g, " ") + " ";
  let best: { key: string; len: number; end: number } | null = null;
  for (const o of fitSearchOptions) {
    for (const term of o.terms) {
      const t = normalize(term.replace(/\+/g, " plus ")).replace(/\s+/g, " ");
      if (t.length < 4) continue;
      const at = q.indexOf(" " + t + " ");
      if (at >= 0 && (!best || t.length > best.len)) best = { key: o.key, len: t.length, end: at + t.length + 2 };
    }
  }
  if (!best) return { key: null, ambiguous: false };
  const next = q.slice(best.end).trim().split(" ")[0];
  if (next && isVariantToken(next)) return { key: null, ambiguous: true };
  return { key: best.key, ambiguous: false };
}

export function findAccessoryKind(query: string): KindSlug | null {
  const strong = ACCESSORY_KINDS.find((k) => k.pattern.test(query));
  return strong ? strong.slug : null;
}

const searchHref = (q: string) => "/search?q=" + encodeURIComponent(q.trim().slice(0, 120));
/** A recognised template opens its project page; free text without a template goes to the need finder. */
const projectHref = (q: string, typeId?: string | null) =>
  typeId ? "/project/" + encodeURIComponent(typeId) : "/autopilot?q=" + encodeURIComponent(q.trim().slice(0, 120));

function resolve(base: Omit<Route, "engine" | "href"> & { engine: Engine; href: string }, query: string): Route {
  if (ENGINE_READY[base.engine]) return base;
  return { ...base, engine: "catalog", href: searchHref(query), degradedFrom: base.engine,
    reasons: [...base.reasons, "המנוע הזה עדיין לא זמין, לכן מוצגת חיפוש בקטלוג."] };
}

export function routeIntent(raw: string, types: ProductType[] = visibleTypes()): RouteResult {
  const query = raw.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
  const empty: RouteResult = { intent: "unknown", engine: "catalog", href: "/search", confidence: "low", reasons: [], budgetIls: null, typeId: null, fitModel: null, fitKind: null, secondary: [] };
  if (!query || (query.match(/[\p{L}\p{N}]/gu)?.length ?? 0) < 2) return empty;

  const budgetIls = extractBudget(query);
  const check = hasAny(query, CHECK), alt = hasAny(query, ALTERNATIVE), maint = hasAny(query, MAINTAIN);
  const missing = hasAny(query, MISSING), homeCue = hasAny(query, HOME);
  const build = hasAny(query, BUILD), problem = hasAny(query, PROBLEM), accWords = hasAny(query, ACCESSORY_WORDS);
  const model = findFitModel(query);
  const device = hasAny(query, DEVICE);
  // Kind patterns are loose (built for listing titles): they count only with a device context.
  const kind = model.key || device.length ? findAccessoryKind(query) : null;
  const matches = matchNeed(query, types);
  const top = matches[0] && matches[0].score >= 3 ? matches[0] : null;
  const typeId = top?.type.id ?? null;

  const candidates: Route[] = [];
  const add = (r: Route) => candidates.push(r);

  if (check.length) add(resolve({ intent: "check_purchase", engine: "check", href: "/check?q=" + encodeURIComponent(query.slice(0, 120)), confidence: "medium", reasons: ["זוהתה שאלת כדאיות: " + check[0]] }, query));
  if (homeCue.length) add(resolve({ intent: "maintain_product", engine: "home", href: "/home", confidence: "medium", reasons: ["זוהתה בקשה לנהל מוצרים שכבר יש לכם: " + homeCue[0]] }, query));
  if (alt.length) add(resolve({ intent: "find_alternative", engine: "catalog", href: searchHref(query), confidence: "medium", reasons: ["זוהתה בקשת חלופה: " + alt[0]] }, query));
  if (model.key || model.ambiguous || (device.length && (kind || accWords.length))) {
    const m = model.key ? modelByKey(model.key) : null;
    const href = m ? modelPath(m) + (kind ? "?kind=" + kind : "") : "/fit" + (model.ambiguous || kind ? "?q=" + encodeURIComponent(query.slice(0, 80)) : "");
    const reasons = [m ? "דגם מזוהה: " + m.name : model.ambiguous ? "הדגם כולל תוספת שאינה ברשימה: ההתאמה תיבדק ידנית" : "זוהה אביזר או חלק חילוף"];
    add(resolve({ intent: maint.length ? "maintain_product" : "find_accessory", engine: "fit", href, confidence: m ? "high" : "medium", reasons }, query));
  }
  if (maint.length && !candidates.some((c) => c.intent === "maintain_product"))
    add(resolve({ intent: "maintain_product", engine: "home", href: "/home", confidence: "low", reasons: ["זוהתה שאלת תחזוקה: " + maint[0]] }, query));
  if (top && missing.length) add(resolve({ intent: "plan_project", engine: "project", href: projectHref(query, typeId), confidence: "medium", reasons: ["זוהתה שאלה מה חסר: " + missing[0], "סמנו ברשימה מה כבר יש לכם ונראה מה נשאר"] }, query));
  else if (top && (build.length || budgetIls)) add(resolve({ intent: "plan_project", engine: "project", href: projectHref(query, typeId), confidence: "high", reasons: ["זוהה פרויקט: " + top.type.name] }, query));
  else if (top && problem.length) add(resolve({ intent: "solve_problem", engine: "project", href: projectHref(query, typeId), confidence: "medium", reasons: ["זוהתה בעיה: " + problem[0], "נושא: " + top.type.name] }, query));
  else if (build.length && !top) add(resolve({ intent: "plan_project", engine: "project", href: projectHref(query), confidence: "low", reasons: ["זוהה רצון לבנות או להתקין, אבל לא נמצאה תבנית מתאימה"] }, query));
  if (top && !candidates.some((c) => c.engine === "project"))
    add(resolve({ intent: "find_product", engine: "catalog", href: searchHref(query), confidence: "medium", reasons: ["מוצר מוכר: " + top.type.name] }, query));
  // A known product type also has a planning page: offered next to the search, never instead of it.
  if (top && !candidates.some((c) => c.engine === "project"))
    add(resolve({ intent: "plan_project", engine: "project", href: projectHref(query, typeId), confidence: "low", reasons: ["אפשר גם לתכנן את הקנייה: " + top.type.name] }, query));
  if (!candidates.length) add({ intent: "find_product", engine: "catalog", href: searchHref(query), confidence: tokens(query).length >= 2 ? "medium" : "low", reasons: ["חיפוש מוצר בקטלוג"] });

  const [first, ...secondary] = candidates;
  return { ...first, budgetIls, typeId, fitModel: model.key, fitKind: kind, secondary };
}
