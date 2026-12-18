// Why a search result is shown. Pure and deterministic. This is SEARCH relevance, never a compatibility claim:
// a word match says "your words appear in the listing", it does not say the part fits anything.
import { normalize, tokens, variants } from "../preflight/text.ts";
import { extractBudget, findFitModel } from "./intent.ts";
import { modelByKey, modelLabel } from "../fit/reference.ts";

export type ReasonKind = "words" | "category" | "model" | "part" | "budget";
export type Reason = { kind: ReasonKind; text: string };
export type Relevance = { reasons: Reason[]; /** Always "not-verified": relevance is not fit. */ compatibility: "not-verified"; note: string };
export const RELEVANCE_NOTE = "התאמה לחיפוש בלבד. תאימות טכנית נבדקת בנפרד.";

const STOP = new Set(["של", "עם", "בלי", "עד", "את", "או", "על", "for", "the", "and", "with"]);
const isPart = (t: string) => /^(?=.*\d)[a-z0-9][a-z0-9-]{3,}$/.test(t);

/** query words that appear in the title (tolerant of Hebrew prefixes), and part-number-like tokens among them. */
function titleHits(query: string, title: string) {
  const hay = new Set(tokens(title).flatMap(variants));
  const words = [...new Set(tokens(query).filter((t) => t.length >= 2 && !STOP.has(t) && !/^\d+$/.test(t)))];
  const hits = words.filter((w) => variants(w).some((v) => hay.has(v)));
  return { words, hits, parts: hits.filter(isPart) };
}

export function explainRelevance(query: string, item: { title: string; category?: string | null; price?: number | null; currency?: string | null }): Relevance {
  const reasons: Reason[] = [];
  const q = query.trim();
  if (q) {
    const { hits, parts } = titleHits(q, item.title);
    if (hits.length) reasons.push({ kind: "words", text: "מילים מהחיפוש בכותרת: " + hits.slice(0, 4).join(", ") });
    if (parts.length) reasons.push({ kind: "part", text: "מספר דגם או מק״ט בכותרת: " + parts.slice(0, 2).join(", ") + " (תאימות לא נבדקה)" });
    const m = findFitModel(q);
    const model = m.key ? modelByKey(m.key) : null;
    if (model && normalize(item.title).includes(normalize(model.name))) reasons.push({ kind: "model", text: "הדגם בחיפוש מוזכר בכותרת: " + modelLabel(model) + " (לפי המוכר, לא אומת)" });
    if (item.category) {
      const cat = normalize(item.category);
      if (cat && tokens(q).some((t) => t.length >= 3 && variants(t).some((v) => cat.split(" ").includes(v)))) reasons.push({ kind: "category", text: "קטגוריה: " + item.category });
    }
    const budget = extractBudget(q);
    if (budget !== null && item.currency === "ILS" && typeof item.price === "number" && item.price > 0 && item.price <= budget)
      reasons.push({ kind: "budget", text: `המחיר ששמור (${item.price} ₪) בתוך התקציב שכתבתם` });
  }
  return { reasons, compatibility: "not-verified", note: RELEVANCE_NOTE };
}
