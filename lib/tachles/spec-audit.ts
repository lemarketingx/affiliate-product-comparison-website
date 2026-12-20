// Admin audit helpers for the specs layer (pure): what is missing, what contradicts.
import { schemaFor } from "./specs.ts";

export type SpecRow = { id: number; manufacturer: string; model: string; mpn: string | null; category: string; attrs: Record<string, unknown>; status: string; source_url: string | null };

/** Schema fields with no value yet: the "missing specs" list. Unknown stays unknown. */
export function missingFields(category: string, attrs: Record<string, unknown>) {
  const s = schemaFor(category);
  return s ? s.fields.filter((f) => attrs[f.key] === undefined || attrs[f.key] === null).map((f) => ({ key: f.key, label: f.label })) : [];
}

export type Conflict = { identity: string; key: string; values: { id: number; value: unknown; status: string }[] };
/** Two non-rejected rows for the same manufacturer+model(+mpn) that disagree on a shared attribute. */
export function findConflicts(rows: readonly SpecRow[]): Conflict[] {
  const groups = new Map<string, SpecRow[]>();
  for (const r of rows) {
    if (r.status === "rejected") continue;
    const k = [r.manufacturer, r.model, r.mpn ?? ""].map((x) => x.trim().toLowerCase()).join("|");
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
  }
  const out: Conflict[] = [];
  for (const [identity, g] of groups) {
    if (g.length < 2) continue;
    const keys = new Set(g.flatMap((r) => Object.keys(r.attrs)));
    for (const key of keys) {
      const have = g.filter((r) => r.attrs[key] !== undefined && r.attrs[key] !== null);
      if (have.length >= 2 && new Set(have.map((r) => JSON.stringify(r.attrs[key]))).size > 1)
        out.push({ identity, key, values: have.map((r) => ({ id: r.id, value: r.attrs[key], status: r.status })) });
    }
  }
  return out;
}
