import { adminSession } from "../../../../lib/dealpilot/auth";
import { allowRequest } from "../../../../lib/dealpilot/rate-limit";
import { sameRequestOrigin } from "../../../../lib/dealpilot/request-origin";
import { specDecide, specSave } from "../../../../lib/tachles/server";
import { schemaFor, validateAttrs } from "../../../../lib/tachles/specs";

export const runtime = "nodejs";

// Admin-only: create/edit a spec (validated against the category schema) or decide on it.
// A spec is only "verified" with a source URL (https) and source kind; the database enforces it too.
const SOURCE_KINDS = ["manufacturer", "supplier_feed", "retailer", "admin_entry"];
const clean = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n) : "");
const list = (v: unknown) => (typeof v === "string" ? v.split("\n").map((x) => clean(x, 120)).filter(Boolean).slice(0, 40) : []);

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const fail = (code: string, status: number, extra?: unknown) => Response.json({ code, extra }, { status, headers });
  const session = await adminSession();
  if (!session) return fail("UNAUTHORIZED", 401);
  if (!sameRequestOrigin(request)) return fail("INVALID_ORIGIN", 403);
  if (!allowRequest("admin-specs", 60)) return fail("RATE_LIMITED", 429);
  let b: Record<string, unknown>;
  try { b = await request.json(); } catch { return fail("INVALID_JSON", 400); }
  const url = clean(b.source_url, 500);
  if (url && !/^https:\/\/[^\s]+$/.test(url)) return fail("INVALID_SOURCE_URL", 400);
  const kind = clean(b.source_kind, 30);
  if (kind && !SOURCE_KINDS.includes(kind)) return fail("INVALID_SOURCE_KIND", 400);

  if (b.action === "decide") {
    const id = Number(b.id), decision = b.decision;
    if (!Number.isSafeInteger(id) || id < 1) return fail("INVALID_ID", 400);
    if (decision !== "verify" && decision !== "dispute" && decision !== "reject") return fail("INVALID_DECISION", 400);
    if (decision === "verify" && (!url || !kind)) return fail("SOURCE_REQUIRED", 400);
    const r = await specDecide({ id, decision, source_url: url || null, source_kind: kind || null, note: clean(b.note, 300) || null, actor: "admin" });
    return r.available ? Response.json({ ok: true }, { headers }) : fail("SPEC_STORE_" + r.reason.toUpperCase(), 503);
  }
  if (b.action === "save") {
    const category = clean(b.category, 40);
    if (!schemaFor(category)) return fail("UNKNOWN_CATEGORY", 400);
    const attrs = b.attrs && typeof b.attrs === "object" && !Array.isArray(b.attrs) ? (b.attrs as Record<string, unknown>) : {};
    const v = validateAttrs(category, attrs);
    if (!v.ok) return fail("INVALID_ATTRS", 400, v.issues);
    const manufacturer = clean(b.manufacturer, 80), model = clean(b.model, 80);
    if (!manufacturer || !model) return fail("MANUFACTURER_AND_MODEL_REQUIRED", 400);
    const id = b.id === undefined ? undefined : Number(b.id);
    if (id !== undefined && (!Number.isSafeInteger(id) || id < 1)) return fail("INVALID_ID", 400);
    const r = await specSave({
      id, manufacturer, model, brand: clean(b.brand, 80) || null, mpn: clean(b.mpn, 60) || null, gtin: clean(b.gtin, 14) || null,
      category, attrs, package_contents: list(b.package_contents), requires: list(b.requires), limitations: list(b.limitations),
      source_kind: kind || null, source_url: url || null, actor: "admin", note: clean(b.note, 300) || null,
    });
    return r.available ? Response.json({ ok: true, id: r.data.id }, { headers }) : fail("SPEC_STORE_" + r.reason.toUpperCase(), 503);
  }
  return fail("UNKNOWN_ACTION", 400);
}
