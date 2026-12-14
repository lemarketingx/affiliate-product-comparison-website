// TACHLES PROJECT basket maths. Pure, deterministic, testable. No AI and no provider calls.
// Price policy (CLAUDE.md): only a provider-returned ILS price with its observation time counts;
// a stale or non-ILS price is withheld and the line is reported as unknown, never guessed.
import type { ItemStatus } from "../preflight/types.ts";

export const MAX_PRICE_AGE_HOURS = 30;

/** What is known about an offer, per dimension. A fresh price proves nothing about fit. */
export type Level = "verified" | "seller_stated" | "unknown";
export type OfferVerification = { spec: Level; compat: Level; availability: Level };
/** Nothing is assumed: the provider API gives no stock field, and no spec/compat evidence unless recorded. */
export const UNVERIFIED: OfferVerification = { spec: "unknown", compat: "unknown", availability: "unknown" };

export type Offer = {
  id: string;
  /** Per-dimension verification. Absent = all unknown. Price freshness is judged from price/observedAt, not here. */
  verification?: OfferVerification;
  provider: "aliexpress" | "ksp";
  title: string;
  /** Provider-returned unit price, or null when there is none. */
  price: number | null;
  currency: string | null;
  /** ISO time the provider price was observed. */
  observedAt: string | null;
  /** KSP: the stored price is shown with its update time and is not withheld by age (owner decision); never shown as verified. */
  noExpiry?: boolean;
};

export type Line = {
  id: string;
  label: string;
  status: ItemStatus;
  qty: number;
  /** The visitor already owns it. */
  have?: boolean;
  /** The visitor removed it from the plan. */
  removed?: boolean;
  offers: Offer[];
  chosen?: string | null;
};

export type PricedOffer = { offer: Offer; unit: number };

/** A price may be shown and summed only if ILS, positive, and fresh. */
export function usablePrice(o: Offer, nowMs: number, maxAgeHours = MAX_PRICE_AGE_HOURS): number | null {
  if (o.currency !== "ILS" || o.price === null || !Number.isFinite(o.price) || o.price <= 0) return null;
  if (!o.observedAt) return null;
  const t = Date.parse(o.observedAt);
  if (!Number.isFinite(t) || t > nowMs + 60_000 || (!o.noExpiry && nowMs - t > maxAgeHours * 3_600_000)) return null;
  return o.price;
}

/** The offer the line uses: the visitor's choice if usable, else the cheapest usable one. */
export function activeOffer(line: Line, nowMs: number): PricedOffer | null {
  const priced = line.offers.flatMap((offer) => { const unit = usablePrice(offer, nowMs); return unit === null ? [] : [{ offer, unit }]; });
  const picked = line.chosen ? priced.find((p) => p.offer.id === line.chosen) : undefined;
  return picked ?? priced.sort((a, b) => a.unit - b.unit)[0] ?? null;
}

export type BasketResult = {
  /** Sum of lines that count and have a usable price. */
  knownTotal: number;
  /** Lines that count (not owned, not removed, not in the box) but have no usable price: the total is incomplete. */
  unknownLines: string[];
  counted: string[];
  excluded: string[];
  /** True when at least one counted line has no usable price: show "from", never a final price. */
  incomplete: boolean;
  budget: number | null;
  /** Positive = over budget (on known prices only). null when there is no budget. */
  overBudget: number | null;
};

const counts = (l: Line) => !l.removed && !l.have && l.status !== "in_box" && l.qty > 0;
const qtyOf = (l: Line) => Math.min(99, Math.max(0, Math.floor(l.qty)));

export function computeBasket(lines: Line[], opts: { nowMs: number; budget?: number | null }): BasketResult {
  let knownTotal = 0;
  const unknownLines: string[] = [], counted: string[] = [], excluded: string[] = [];
  for (const l of lines) {
    if (!counts(l)) { excluded.push(l.id); continue; }
    counted.push(l.id);
    const offer = activeOffer(l, opts.nowMs);
    if (offer) knownTotal += offer.unit * qtyOf(l); else unknownLines.push(l.id);
  }
  knownTotal = Math.round(knownTotal * 100) / 100;
  const budget = opts.budget && opts.budget > 0 ? opts.budget : null;
  return { knownTotal, unknownLines, counted, excluded, incomplete: unknownLines.length > 0, budget,
    overBudget: budget === null ? null : Math.round((knownTotal - budget) * 100) / 100 };
}

export type Trim = { removeIds: string[]; knownTotal: number; fits: boolean };

/** Suggest what to drop to fit the budget: optional first, then recommended, most expensive first.
 *  Required lines are never suggested; if they alone exceed the budget, `fits` is false. */
export function suggestTrim(lines: Line[], budget: number, nowMs: number): Trim {
  const removeIds: string[] = [];
  const work = lines.map((l) => ({ ...l }));
  const total = () => computeBasket(work, { nowMs }).knownTotal;
  for (const status of ["optional", "recommended"] as const) {
    const candidates = work
      .filter((l) => counts(l) && l.status === status)
      .map((l) => ({ l, cost: (activeOffer(l, nowMs)?.unit ?? 0) * qtyOf(l) }))
      .filter((c) => c.cost > 0)
      .sort((a, b) => b.cost - a.cost);
    for (const c of candidates) {
      if (total() <= budget) break;
      c.l.removed = true; removeIds.push(c.l.id);
    }
  }
  return { removeIds, knownTotal: total(), fits: total() <= budget };
}

/** Shareable state without a server: "b:2000;q:cams.2,ups.1;r:screen;c:nvr.ae123". */
export type BasketState = { budget: number | null; qty: Record<string, number>; removed: string[]; have: string[]; chosen: Record<string, string> };
const ID = /^(?!__proto__$|constructor$|prototype$)[\w-]{1,32}$/;
export function encodeState(s: BasketState): string {
  const parts: string[] = [];
  if (s.budget) parts.push("b:" + Math.round(s.budget));
  const q = Object.entries(s.qty).filter(([k, v]) => ID.test(k) && v >= 0 && v <= 99).map(([k, v]) => k + "." + Math.floor(v));
  if (q.length) parts.push("q:" + q.join(","));
  const r = s.removed.filter((x) => ID.test(x)); if (r.length) parts.push("r:" + r.join(","));
  const h = s.have.filter((x) => ID.test(x)); if (h.length) parts.push("h:" + h.join(","));
  const c = Object.entries(s.chosen).filter(([k, v]) => ID.test(k) && ID.test(v)).map(([k, v]) => k + "." + v);
  if (c.length) parts.push("c:" + c.join(","));
  return parts.join(";");
}
export function decodeState(raw: string | null | undefined): BasketState {
  const out: BasketState = { budget: null, qty: {}, removed: [], have: [], chosen: {} };
  for (const part of (raw ?? "").slice(0, 800).split(";")) {
    const i = part.indexOf(":"); if (i < 0) continue;
    const key = part.slice(0, i), val = part.slice(i + 1);
    const items = val.split(",").filter(Boolean).slice(0, 60);
    if (key === "b") { const n = Number(val); if (Number.isFinite(n) && n > 0 && n <= 500000) out.budget = Math.round(n); }
    else if (key === "q") for (const it of items) { const [k, v] = it.split("."); const n = Number(v); if (ID.test(k ?? "") && Number.isInteger(n) && n >= 0 && n <= 99) out.qty[k] = n; }
    else if (key === "r") out.removed = items.filter((x) => ID.test(x));
    else if (key === "h") out.have = items.filter((x) => ID.test(x));
    else if (key === "c") for (const it of items) { const [k, v] = it.split("."); if (ID.test(k ?? "") && ID.test(v ?? "")) out.chosen[k] = v; }
  }
  return out;
}
export function applyState(lines: Line[], s: BasketState): Line[] {
  return lines.map((l) => ({ ...l, qty: s.qty[l.id] ?? l.qty, removed: s.removed.includes(l.id) || l.removed, have: s.have.includes(l.id) || l.have, chosen: s.chosen[l.id] ?? l.chosen }));
}
