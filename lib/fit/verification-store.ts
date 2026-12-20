// Pure mapping between database rows (dp_fit_verifications) and VerificationRecord, plus the one way a record reaches
// shoppers: a record that listingStatus() calls "verified_listing" acts as an approval of that listing for that model
// (the same path as an admin approval). Part-to-model evidence alone, or a seller claim, never does.
import type { Decision } from "./match.ts";
import { listingStatus, validateRecord, type ListingIdentity, type VerificationLevel, type VerificationRecord } from "./verification-record.ts";

export type VerificationRow = {
  id: number; model: string; variant: string | null; kind: string; part_number: string | null; source_url: string | null; source_name: string | null;
  checked_at: string | null; evidence: string | null; limitations: string | null; level: VerificationLevel;
  listing_id: string | null; listing_identity: ListingIdentity; listing_evidence: string | null; created_at?: string;
};

export const rowToRecord = (r: VerificationRow): VerificationRecord => ({
  manufacturer: r.model.split("/")[0], model: r.model, variant: r.variant, kind: r.kind, partNumber: r.part_number, sourceUrl: r.source_url,
  sourceName: r.source_name, checkedAt: r.checked_at ? r.checked_at.slice(0, 10) : null, evidence: r.evidence, limitations: r.limitations,
  level: r.level, listingId: r.listing_id, listingIdentity: r.listing_identity, listingEvidence: r.listing_evidence,
});

export const recordToArgs = (r: VerificationRecord, id?: number) => ({
  ...(id ? { id: String(id) } : {}),
  model: r.model, variant: r.variant ?? "", kind: r.kind, part_number: r.partNumber ?? "", source_url: r.sourceUrl ?? "", source_name: r.sourceName ?? "",
  checked_at: r.checkedAt ?? "", evidence: r.evidence ?? "", limitations: r.limitations ?? "", level: r.level,
  listing_id: r.listingId ?? "", listing_identity: r.listingIdentity, listing_evidence: r.listingEvidence ?? "",
});

/** Approvals derived from verified listing records. Existing admin decisions (approve or reject) always win; a record never
 *  overrides a rejection. Invalid or unverified records yield nothing. */
export function decisionsFromRecords(rows: readonly VerificationRow[], existing: readonly Decision[]): Decision[] {
  const taken = new Set(existing.map((d) => d.product_id + "|" + d.model));
  const out: Decision[] = [];
  for (const row of rows) {
    const rec = rowToRecord(row);
    if (listingStatus(rec) !== "verified_listing" || validateRecord(rec).length) continue;
    const key = rec.listingId + "|" + rec.model;
    if (taken.has(key)) continue;
    taken.add(key);
    out.push({ product_id: rec.listingId as string, model: rec.model, decision: "approve", kinds: [rec.kind], origin: null, note: "מקור: " + (rec.sourceName || rec.sourceUrl) });
  }
  return out;
}
