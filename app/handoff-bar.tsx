import Link from "next/link";
import { parseHandoff, backLabel, hasContext } from "../lib/tachles/handoff";
import { FIT_MODELS, modelKey, modelLabel } from "../lib/fit/reference";

type SP = Record<string, string | string[] | undefined>;

/** Shows what the visitor already told us and the way back. Renders nothing without carried context. */
export function HandoffBar({ sp }: { sp: SP }) {
  const h = parseHandoff(sp);
  if (!hasContext(h)) return null;
  const model = h.model ? FIT_MODELS.find((m) => modelKey(m) === h.model) : null;
  const back = backLabel(h);
  const chips: string[] = [];
  if (h.budget) chips.push("תקציב ₪" + h.budget.toLocaleString("he-IL"));
  if (model) chips.push("דגם: " + modelLabel(model));
  if (h.part) chips.push("מק״ט: " + h.part);
  if (h.req) chips.push("דרישה: " + h.req);
  return (
    <aside className="ho-bar" aria-label="המידע שכבר מסרתם">
      {back && h.ret && <Link className="ho-back" href={h.ret}>← {back}</Link>}
      {chips.length > 0 && <ul className="ho-chips">{chips.map((c) => <li key={c} dir="auto">{c}</li>)}</ul>}
    </aside>
  );
}
