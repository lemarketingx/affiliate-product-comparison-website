// Verification record for one FIT match (manufacturer evidence process, docs/tachles-2/36).
// Pure validator: a record can reach level "verified" only with a manufacturer part number, an
// official https page on a known manufacturer host, a quote from that page and a check date.
// A seller claim is never upgraded by this module; "possible" stays "possible" without evidence.

export type VerificationLevel = "verified" | "possible" | "rejected";

export type VerificationRecord = {
  manufacturer: string;
  model: string; // exact model key, e.g. "dreame/x40-ultra"
  variant: string | null; // regional/sub variant, null = not specified by the source
  kind: string;
  partNumber: string | null; // manufacturer accessory part number
  sourceUrl: string | null;
  sourceName: string | null;
  checkedAt: string | null; // YYYY-MM-DD
  evidence: string | null; // verbatim quote from the official page
  limitations: string | null;
  level: VerificationLevel;
};

export const OFFICIAL_HOSTS: Record<string, string[]> = {
  dreame: ["dreametech.com", "dreame.com"],
  roborock: ["roborock.com", "us.roborock.com", "eu.roborock.com"],
  dyson: ["dyson.com", "dyson.co.il"],
  hp: ["hp.com", "support.hp.com"],
  brother: ["brother.com", "brother.co.il", "brother.eu"],
  epson: ["epson.com", "epson.co.il", "epson.eu"],
  canon: ["canon.co.il", "canon.com", "canon-europe.com"],
  xiaomi: ["mi.com", "xiaomi.com"],
};

export function hostAllowed(manufacturer: string, url: string): boolean {
  let u: URL;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== "https:") return false;
  const host = u.hostname.toLowerCase();
  return (OFFICIAL_HOSTS[manufacturer.toLowerCase()] ?? []).some((h) => host === h || host.endsWith("." + h));
}

export function validateRecord(r: VerificationRecord, today = new Date().toISOString().slice(0, 10)): string[] {
  const errors: string[] = [];
  if (!r.manufacturer.trim()) errors.push("manufacturer_missing");
  if (!/^[a-z0-9]+\/[a-z0-9-]+$/.test(r.model)) errors.push("model_invalid");
  if (!r.kind.trim()) errors.push("kind_missing");
  if (r.checkedAt && (!/^\d{4}-\d{2}-\d{2}$/.test(r.checkedAt) || r.checkedAt > today)) errors.push("checked_at_invalid");
  if (r.level === "verified") {
    if (!r.partNumber || !/^[A-Za-z0-9.\-_/]{4,40}$/.test(r.partNumber)) errors.push("part_number_required");
    if (!r.sourceUrl || !hostAllowed(r.manufacturer, r.sourceUrl)) errors.push("official_source_required");
    if (!r.evidence || r.evidence.trim().length < 8) errors.push("evidence_quote_required");
    if (!r.checkedAt) errors.push("checked_at_required");
    if (!r.model.startsWith(r.manufacturer.toLowerCase() + "/") && r.manufacturer.toLowerCase() !== r.model.split("/")[0]) errors.push("model_manufacturer_mismatch");
  }
  if (r.level === "possible" && !r.limitations) errors.push("limitations_required_for_possible");
  return errors;
}

/** The only legal upgrade path: seller claim -> verified, and only through a valid record. */
export function canUpgrade(r: VerificationRecord): boolean {
  return r.level === "verified" && validateRecord(r).length === 0;
}
