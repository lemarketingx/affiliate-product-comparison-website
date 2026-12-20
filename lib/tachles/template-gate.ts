// Public-readiness gate for a project template. A template is shown to the public only when it passes
// every check here AND the owner approval list names it (lib/preflight/approvals.ts). Failing templates stay hidden.
import type { ProductType } from "../preflight/types.ts";

/** Templates whose subject carries a safety or professional-work limit: they must state it. */
export const NEEDS_PROFESSIONAL_NOTE = new Set(["garden-irrigation", "moving-home", "hand-tools", "pets", "home-maintenance", "car-accessories", "home-workstation"]);
/** Quantities of these depend on the household/device: they must list what to measure. */
const NUMBER_WITH_UNIT = /\d[\d.,]*\s?(%|₪|ש״ח|ש"ח|מ״ר|מ"ר|מטר|ליטר|וואט|ואט|מ״מ|ק״ג|שעות|ימים|W\b|mm\b|kg\b)/;

export function templateGate(t: ProductType): string[] {
  const f: string[] = [];
  if (!t.name || !t.need) f.push("name/need missing");
  if (t.synonyms.length < 3) f.push("fewer than 3 synonyms");
  if (!t.detect.length) f.push("no detect terms");
  const required = t.manifest.filter((m) => m.status === "required");
  if (required.length < 2) f.push("fewer than 2 required items");
  if (t.manifest.some((m) => !m.why.trim())) f.push("an item has no explanation");
  if (t.rules.length < 2) f.push("fewer than 2 rules");
  if (!t.questions.length) f.push("no questionnaire");
  if (!t.search.length) f.push("no search terms");
  if (!t.buyLocal.trim()) f.push("no buy-local note");
  if ((t.measure?.length ?? 0) < 2) f.push("fewer than 2 'what to measure' items: quantities would be guessed");
  if (NEEDS_PROFESSIONAL_NOTE.has(t.id) && !t.professional) f.push("no safety / professional-work note");
  const claims = [...t.rules, ...(t.israel ?? [])];
  for (const c of claims) {
    const text = (c as { text: string }).text;
    if (!c.general && !c.source && !c.needsVerification) f.push("unsourced claim: " + text.slice(0, 30));
    if (NUMBER_WITH_UNIT.test(text) && !c.source) f.push("number presented without a source: " + text.slice(0, 30));
  }
  for (const m of t.manifest) if (NUMBER_WITH_UNIT.test(m.why)) f.push("number in item text: " + m.id);
  for (const m of t.measure ?? []) if (NUMBER_WITH_UNIT.test(m.why) || NUMBER_WITH_UNIT.test(m.label)) f.push("number in measure text");
  return f;
}
