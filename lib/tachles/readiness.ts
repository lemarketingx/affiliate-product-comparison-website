// Category readiness gate: a category/template is "active" only when enough of its required
// components can be answered with a verified, fresh, priced offer. No reliable answer, no activity.
import { activeOffer, type Line } from "./basket.ts";

/** Share of required lines that need a priced offer before a template may be shown as active. */
export const ACTIVE_COVERAGE = 0.6;
/** And at least this many required lines must be covered (a one-line template is not a solution). */
export const MIN_COVERED_LINES = 2;

export type Readiness = { templateId: string; required: number; covered: number; coverage: number; active: boolean; missing: string[] };

export function templateReadiness(templateId: string, lines: Line[], nowMs: number): Readiness {
  const required = lines.filter((l) => l.status === "required");
  const covered = required.filter((l) => activeOffer(l, nowMs));
  const coverage = required.length ? covered.length / required.length : 0;
  return {
    templateId, required: required.length, covered: covered.length,
    coverage: Math.round(coverage * 100) / 100,
    active: covered.length >= MIN_COVERED_LINES && coverage >= ACTIVE_COVERAGE,
    missing: required.filter((l) => !activeOffer(l, nowMs)).map((l) => l.id),
  };
}
