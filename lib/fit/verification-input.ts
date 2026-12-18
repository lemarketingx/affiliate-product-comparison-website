// Admin input -> VerificationRecord. Strict: unknown model / kind / level / identity are refused, free text is stripped of
// control characters and angle brackets and length-limited, then validateRecord() decides (no verified without evidence).
import { isKind, modelByKey } from "./reference.ts";
import { validateRecord, type ListingIdentity, type VerificationLevel, type VerificationRecord } from "./verification-record.ts";

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, max);
  return t || null;
};

export function parseRecordInput(raw: unknown, today = new Date().toISOString().slice(0, 10)): { ok: true; record: VerificationRecord } | { ok: false; code: string } {
  if (!raw || typeof raw !== "object") return { ok: false, code: "INVALID_RECORD" };
  const b = raw as Record<string, unknown>;
  const model = typeof b.model === "string" ? b.model : "";
  if (!modelByKey(model)) return { ok: false, code: "UNKNOWN_MODEL" };
  const kind = typeof b.kind === "string" ? b.kind : "";
  if (!isKind(kind)) return { ok: false, code: "UNKNOWN_KIND" };
  if (b.level !== "verified" && b.level !== "possible" && b.level !== "rejected") return { ok: false, code: "INVALID_LEVEL" };
  const identity = b.listingIdentity ?? "none";
  if (identity !== "none" && identity !== "oem_sku_in_listing" && identity !== "admin_confirmed") return { ok: false, code: "INVALID_IDENTITY" };
  const listingId = text(b.listingId, 24);
  if (listingId && !/^[0-9]{4,24}$/.test(listingId)) return { ok: false, code: "INVALID_LISTING" };
  const record: VerificationRecord = {
    manufacturer: model.split("/")[0], model, variant: text(b.variant, 40), kind,
    partNumber: text(b.partNumber, 40), sourceUrl: text(b.sourceUrl, 500), sourceName: text(b.sourceName, 120),
    checkedAt: text(b.checkedAt, 10), evidence: text(b.evidence, 600), limitations: text(b.limitations, 300),
    level: b.level as VerificationLevel, listingId, listingIdentity: identity as ListingIdentity, listingEvidence: text(b.listingEvidence, 300),
  };
  const errors = validateRecord(record, today);
  return errors.length ? { ok: false, code: "INVALID_RECORD:" + errors[0].toUpperCase() } : { ok: true, record };
}
