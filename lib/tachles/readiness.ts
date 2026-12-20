// Readiness of a project template. Four levels, and verification is judged per dimension:
// a fresh price (price) never proves the part fits (compat) or meets the need (spec), and
// availability stays unknown while providers give no stock data.
import { usablePrice, UNVERIFIED, type Line, type Offer, type OfferVerification } from "./basket.ts";

export type ReadinessLevel = "NOT_READY" | "PLANNING_READY" | "PARTIALLY_SHOPPABLE" | "FULLY_SHOPPABLE";

export type LineState = "no_offer" | "offered_unverified" | "verified";
export type LineReadiness = {
  id: string; state: LineState;
  price: "fresh" | "none";
  spec: OfferVerification["spec"]; compat: OfferVerification["compat"]; availability: OfferVerification["availability"];
};

export type Readiness = {
  templateId: string;
  level: ReadinessLevel;
  required: number;
  offered: number;
  verified: number;
  lines: LineReadiness[];
  /** Why the level is what it is, in plain words (shown to the visitor and the admin). */
  reasons: string[];
  /** Availability is reported separately: true when at least one offered part has unknown stock. */
  availabilityUnknown: boolean;
};

function bestOffer(line: Line, nowMs: number): { offer: Offer; v: OfferVerification } | null {
  const priced = line.offers.filter((o) => usablePrice(o, nowMs) !== null);
  if (!priced.length) return null;
  const rank = (o: Offer) => { const v = o.verification ?? UNVERIFIED; return (v.compat === "verified" ? 2 : v.compat === "seller_stated" ? 1 : 0) * 3 + (v.spec === "verified" ? 2 : v.spec === "seller_stated" ? 1 : 0); };
  const offer = [...priced].sort((a, b) => rank(b) - rank(a))[0];
  return { offer, v: offer.verification ?? UNVERIFIED };
}

/** `approved`: the template content passed owner approval (lib/preflight/approvals.ts). */
export function templateReadiness(templateId: string, lines: Line[], nowMs: number, approved = true): Readiness {
  const required = lines.filter((l) => l.status === "required");
  const rows: LineReadiness[] = required.map((l) => {
    const b = bestOffer(l, nowMs);
    if (!b) return { id: l.id, state: "no_offer", price: "none", spec: "unknown", compat: "unknown", availability: "unknown" };
    const verified = b.v.spec === "verified" && b.v.compat === "verified";
    return { id: l.id, state: verified ? "verified" : "offered_unverified", price: "fresh", spec: b.v.spec, compat: b.v.compat, availability: b.v.availability };
  });
  const offered = rows.filter((r) => r.state !== "no_offer").length;
  const verified = rows.filter((r) => r.state === "verified").length;
  const reasons: string[] = [];
  let level: ReadinessLevel;
  if (!approved) { level = "NOT_READY"; reasons.push("תוכן התבנית עוד לא אושר לפרסום."); }
  else if (!required.length) { level = "NOT_READY"; reasons.push("לתבנית אין רכיבי חובה מוגדרים: אי אפשר לתת פתרון אמין."); }
  else if (verified === required.length) { level = "FULLY_SHOPPABLE"; reasons.push("לכל רכיבי החובה יש הצעה עם מחיר טרי, מפרט ותאימות מאומתים."); }
  else if (offered > 0) { level = "PARTIALLY_SHOPPABLE"; reasons.push(`יש הצעות ל־${offered} מתוך ${required.length} רכיבי חובה; ${verified} מהם מאומתים במפרט ובתאימות.`); }
  else { level = "PLANNING_READY"; reasons.push("אפשר לבנות רשימת דרישות וציוד, אך אין עדיין הצעת רכישה עם מחיר טרי."); }
  if (level === "PARTIALLY_SHOPPABLE" && verified < offered) reasons.push("הצעות לא מאומתות מסומנות: מחיר טרי אינו הוכחה שהמוצר מתאים.");
  return { templateId, level, required: required.length, offered, verified, lines: rows, reasons, availabilityUnknown: rows.some((r) => r.state !== "no_offer" && r.availability !== "verified") };
}

export const LEVEL_LABEL: Record<ReadinessLevel, string> = {
  NOT_READY: "לא מוכן",
  PLANNING_READY: "מוכן לתכנון",
  PARTIALLY_SHOPPABLE: "ניתן לקנות חלק",
  FULLY_SHOPPABLE: "ניתן לקנות הכול",
};
