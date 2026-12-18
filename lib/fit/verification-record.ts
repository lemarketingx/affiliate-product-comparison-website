// Verification record for one FIT match (manufacturer evidence process, docs/tachles-2/36).
// Pure validator: a record can reach level "verified" only with a manufacturer part number, an
// official https page on a known manufacturer host, a quote from that page and a check date.
// A seller claim is never upgraded by this module; "possible" stays "possible" without evidence.

export type VerificationLevel = "verified" | "possible" | "rejected";

/** Two different facts. (1) part_to_model: the manufacturer says accessory part N fits model M (official page).
 *  (2) listing_is_part: THIS seller listing is that accessory, shown by the manufacturer part number in the listing
 *  (oem_sku_in_listing) or by an admin who inspected it (admin_confirmed). A listing is "verified" only with both;
 *  similarity of names, orders, ratings or AI never establishes (2). */
export type ListingIdentity = "oem_sku_in_listing" | "admin_confirmed" | "none";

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
  listingId: string | null; // product_id / UIN of the seller listing this record is about (null = part-to-model fact only)
  listingIdentity: ListingIdentity;
  listingEvidence: string | null; // where the part number appears in the listing, or the admin's note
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
  if (r.level === "verified" && r.listingId) {
    if (r.listingIdentity === "none") errors.push("listing_identity_required");
    if (r.listingIdentity === "oem_sku_in_listing" && (!r.partNumber || !r.listingEvidence || !r.listingEvidence.includes(r.partNumber))) errors.push("listing_must_contain_part_number");
    if (r.listingIdentity === "admin_confirmed" && !r.listingEvidence) errors.push("admin_note_required");
  }
  if (r.level === "verified" && !r.listingId && r.listingIdentity !== "none") errors.push("identity_without_listing");
  if (r.level === "possible" && !r.limitations) errors.push("limitations_required_for_possible");
  return errors;
}

/** The only legal upgrade path: seller claim -> verified, and only through a valid record. */
export function canUpgrade(r: VerificationRecord): boolean {
  return r.level === "verified" && validateRecord(r).length === 0;
}

/** What a shopper may be told about a listing. Part-to-model evidence alone never makes a listing "verified". */
export function listingStatus(r: VerificationRecord): "verified_listing" | "part_fits_model_listing_unconfirmed" | "seller_claim" {
  if (r.level === "verified" && validateRecord(r).length === 0) return r.listingId && r.listingIdentity !== "none" ? "verified_listing" : "part_fits_model_listing_unconfirmed";
  return "seller_claim";
}
