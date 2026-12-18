// Engine hand-off (pure). A user moving between PROJECT, FIT, CHECK, HOME and search keeps what they
// already told us: budget, model, part number, product, project, requirements, and a way back.
// Everything travels in the URL (no account, no server state, nothing stored) and every value is
// validated here, so a crafted link can neither inject text nor send the visitor off-site.

export type FromEngine = "project" | "fit" | "check" | "home" | "search" | "start";
export const FROM_ENGINES: readonly FromEngine[] = ["project", "fit", "check", "home", "search", "start"];

export type Handoff = {
  from: FromEngine | null;
  /** Same-site path (with query) of the page to return to, exactly as the user left it. */
  ret: string | null;
  budget: number | null;
  /** FIT model key as used by the FIT reference, e.g. "roborock/s8-pro-ultra". */
  model: string | null;
  /** Manufacturer part number the user typed or the listing carried. */
  part: string | null;
  /** Catalog product id (digits). */
  pid: string | null;
  /** Project template id, e.g. "garden-irrigation". */
  project: string | null;
  /** Free-text requirement, short, plain text. */
  req: string | null;
};

export const EMPTY_HANDOFF: Handoff = { from: null, ret: null, budget: null, model: null, part: null, pid: null, project: null, req: null };

type SP = Record<string, string | string[] | undefined> | URLSearchParams;
const get = (sp: SP, k: string): string => {
  const v = sp instanceof URLSearchParams ? sp.get(k) : sp[k];
  return typeof v === "string" ? v : Array.isArray(v) ? v[0] ?? "" : "";
};

/** Only a relative same-site path: one leading slash, no scheme, no protocol-relative form, no control characters. */
export function safeReturn(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 600) return null;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null;
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return null;
  try {
    const u = new URL(raw, "https://tachles.invalid");
    if (u.origin !== "https://tachles.invalid") return null;
    // Preview/admin/API/redirect routes are never a "back" destination.
    if (/^\/(admin|api|go|auth|sign-in)(\/|$)/.test(u.pathname)) return null;
    return u.pathname + u.search;
  } catch { return null; }
}

const plain = (s: string, max: number) => s.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export function parseHandoff(sp: SP): Handoff {
  const from = get(sp, "from") as FromEngine;
  const budget = Number(get(sp, "budget").replace(/[^\d]/g, ""));
  const model = get(sp, "model").toLowerCase();
  const part = plain(get(sp, "part"), 40);
  const pid = get(sp, "pid");
  const project = get(sp, "project");
  const req = plain(get(sp, "req"), 120);
  return {
    from: FROM_ENGINES.includes(from) ? from : null,
    ret: safeReturn(get(sp, "ret")),
    budget: Number.isFinite(budget) && budget >= 50 && budget <= 500000 ? budget : null,
    model: /^[a-z0-9-]{1,40}(\/[a-z0-9-]{1,60}){0,2}$/.test(model) ? model : null,
    part: /^[A-Za-z0-9._\/-]{3,40}$/.test(part) ? part : null,
    pid: /^\d{4,24}$/.test(pid) ? pid : null,
    project: /^[a-z0-9-]{2,40}$/.test(project) ? project : null,
    req: req || null,
  };
}

/** Adds the carried context to a same-site path. Absent fields are omitted; existing params in `path` are kept. */
export function withHandoff(path: string, h: Partial<Handoff>): string {
  const u = new URL(path, "https://tachles.invalid");
  const set = (k: string, v: string | number | null | undefined) => { if (v !== null && v !== undefined && v !== "") u.searchParams.set(k, String(v)); };
  set("from", h.from); set("ret", h.ret ? safeReturn(h.ret) : null); set("budget", h.budget); set("model", h.model);
  set("part", h.part); set("pid", h.pid); set("project", h.project); set("req", h.req);
  return u.pathname + u.search;
}

/** Carry the existing context onward but replace who we came from and where "back" leads. */
export function forward(h: Handoff, from: FromEngine, ret: string | null): Partial<Handoff> {
  return { ...h, from, ret };
}

export const BACK_LABEL: Record<FromEngine, string> = {
  project: "חזרה לפרויקט", fit: "חזרה לתוצאות ההתאמה", check: "חזרה לבדיקת המוצר", home: "חזרה אל הבית שלי", search: "חזרה לתוצאות החיפוש", start: "חזרה לתכנון",
};

/** Text for the back link, or null when there is nowhere safe to go back to. */
export function backLabel(h: Handoff): string | null {
  return h.ret ? (h.from ? BACK_LABEL[h.from] : "חזרה לעמוד הקודם") : null;
}

export function hasContext(h: Handoff): boolean {
  return Boolean(h.ret || h.budget || h.model || h.part || h.pid || h.project || h.req);
}
