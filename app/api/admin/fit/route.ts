import { adminSession } from "../../../../lib/dealpilot/auth";
import { allowRequest } from "../../../../lib/dealpilot/rate-limit";
import { sameRequestOrigin } from "../../../../lib/dealpilot/request-origin";
import { storeConfigured } from "../../../../lib/catalog-store/server";
import { decideFit, deleteVerification, saveVerification, syncFitMatches } from "../../../../lib/fit/server";
import { parseRecordInput } from "../../../../lib/fit/verification-input";
import { isKind, modelByKey } from "../../../../lib/fit/reference";

export const runtime = "nodejs";

// Admin-only TACHLES FIT actions: approve / reject / correct / clear a match, or re-sync now.
// Every value is checked against the reference lists; database errors are returned as short codes.
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const fail = (code: string, status: number) => Response.json({ code }, { status, headers });
  if (!(await adminSession())) return fail("UNAUTHORIZED", 401);
  if (!sameRequestOrigin(request)) return fail("INVALID_ORIGIN", 403);
  if (!storeConfigured()) return fail("STORE_NOT_CONFIGURED", 503);
  if (!allowRequest("admin-fit", 60)) return fail("RATE_LIMITED", 429);
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail("INVALID_JSON", 400);
  }
  try {
    if (body.action === "sync") {
      const r = await syncFitMatches({ allowShrink: true });
      return r.ok ? Response.json(r, { headers }) : fail(r.code ?? "FIT_SYNC_FAILED", 500);
    }
    if (body.action === "decide") {
      const productId = typeof body.productId === "string" ? body.productId : "";
      const model = typeof body.model === "string" ? body.model : "";
      const decision = body.decision;
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(productId)) return fail("INVALID_PRODUCT", 400);
      if (!modelByKey(model)) return fail("UNKNOWN_MODEL", 400);
      if (decision !== "approve" && decision !== "reject" && decision !== "clear") return fail("INVALID_DECISION", 400);
      const kinds = Array.isArray(body.kinds) ? body.kinds.filter((k): k is string => typeof k === "string") : [];
      if (kinds.length > 7 || !kinds.every(isKind)) return fail("UNKNOWN_KIND", 400);
      const origin = body.origin === "original" || body.origin === "compatible" ? body.origin : null;
      const note = typeof body.note === "string" ? body.note.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 200) : null;
      const r = await decideFit({ product_id: productId, model, decision, kinds, origin, note: note || null });
      return Response.json({ ok: true, sync: r }, { headers });
    }
    if (body.action === "verify_save") {
      const parsed = parseRecordInput(body.record);
      if (!parsed.ok) return fail(parsed.code, 400);
      const id = Number.isSafeInteger(body.id) && (body.id as number) > 0 ? (body.id as number) : undefined;
      const r = await saveVerification(parsed.record, id);
      return Response.json({ ok: true, sync: r }, { headers });
    }
    if (body.action === "verify_delete") {
      if (!Number.isSafeInteger(body.id) || (body.id as number) < 1) return fail("INVALID_ID", 400);
      const r = await deleteVerification(body.id as number);
      return Response.json({ ok: true, sync: r }, { headers });
    }
    return fail("UNKNOWN_ACTION", 400);
  } catch (e) {
    const code = e instanceof Error && /^[A-Z0-9_]{3,60}$/.test(e.message) ? e.message : "ACTION_FAILED";
    return fail(code, 500);
  }
}
