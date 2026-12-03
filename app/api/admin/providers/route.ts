import { adminSession } from "../../../../lib/dealpilot/auth";
import { allowRequest } from "../../../../lib/dealpilot/rate-limit";
import { sameRequestOrigin } from "../../../../lib/dealpilot/request-origin";
import { storeConfigured } from "../../../../lib/catalog-store/server";
import { KSP_MAX_INPUT_BYTES, parseKspImport, parseKspPriceUpdate, parseKspReport } from "../../../../lib/providers/ksp/import";
import { logOfferErrors, publishObservedPrice, saveOffers, saveReports, setOfferStatus, updateOfferPrices } from "../../../../lib/providers/server";

export const runtime = "nodejs";
export const maxDuration = 30;

// Admin-only KSP offer management: preview/import a pasted table, CSV or JSON; change status.
// Guarded twice: proxy.ts (/api/admin/*) and the session check here. No outbound requests.
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const fail = (code: string, status: number) => Response.json({ code }, { status, headers });
  if (!(await adminSession())) return fail("UNAUTHORIZED", 401);
  if (!sameRequestOrigin(request)) return fail("INVALID_ORIGIN", 403);
  if (Number(request.headers.get("content-length") ?? 0) > KSP_MAX_INPUT_BYTES + 50_000) return fail("TOO_LARGE", 413);
  if (!allowRequest("admin-providers", 30)) return fail("RATE_LIMITED", 429);
  let body: { action?: unknown; text?: unknown; format?: unknown; verifiedNow?: unknown; ids?: unknown; status?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail("INVALID_JSON", 400);
  }
  try {
    if (body.action === "preview" || body.action === "import") {
      if (typeof body.text !== "string" || !body.text.trim()) return fail("EMPTY_INPUT", 400);
      const format = body.format === "csv" || body.format === "json" || body.format === "manual" ? body.format : "paste";
      const result = parseKspImport(body.text, { verifiedNow: body.verifiedNow === true });
      if (body.action === "preview") return Response.json({ ...result }, { headers });
      if (!storeConfigured()) return fail("STORE_NOT_CONFIGURED", 503);
      if (result.errors.length) await logOfferErrors(result.errors.length, result.errors.slice(0, 20));
      const saved = result.items.length ? await saveOffers(result.items, format) : { inserted: 0, updated: 0 };
      return Response.json({ ...result, saved }, { headers });
    }
    if (body.action === "prices_preview" || body.action === "prices_import") {
      if (typeof body.text !== "string" || !body.text.trim()) return fail("EMPTY_INPUT", 400);
      const result = parseKspPriceUpdate(body.text, { verifiedNow: body.verifiedNow === true });
      if (body.action === "prices_preview") return Response.json(result, { headers });
      if (!storeConfigured()) return fail("STORE_NOT_CONFIGURED", 503);
      const saved = result.items.length ? await updateOfferPrices(result.items) : { updated: 0, not_found: [] };
      return Response.json({ ...result, saved }, { headers });
    }
    if (body.action === "report_preview" || body.action === "report_import") {
      if (typeof body.text !== "string" || !body.text.trim()) return fail("EMPTY_INPUT", 400);
      const result = parseKspReport(body.text);
      if (body.action === "report_preview") return Response.json(result, { headers });
      if (!storeConfigured()) return fail("STORE_NOT_CONFIGURED", 503);
      const saved = result.items.length ? await saveReports(result.items) : { inserted: 0, updated: 0 };
      return Response.json({ ...result, saved }, { headers });
    }
    if (body.action === "observed_price_allowed") {
      if (!storeConfigured()) return fail("STORE_NOT_CONFIGURED", 503);
      const ids = Array.isArray(body.ids) ? [...new Set(body.ids.filter((x): x is string => typeof x === "string" && /^\d{4,12}$/.test(x)))] : [];
      if (!ids.length || ids.length > 500) return fail("INVALID_REQUEST", 400);
      return Response.json(await publishObservedPrice(ids), { headers });
    }
    if (body.action === "status") {
      if (!storeConfigured()) return fail("STORE_NOT_CONFIGURED", 503);
      const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === "string" && /^\d{4,12}$/.test(x)) : [];
      const status = body.status === "published" || body.status === "disabled" || body.status === "draft" ? body.status : null;
      if (!ids.length || ids.length > 500 || !status) return fail("INVALID_REQUEST", 400);
      return Response.json(await setOfferStatus(ids, status), { headers });
    }
    return fail("UNKNOWN_ACTION", 400);
  } catch (e) {
    const code = e instanceof Error && /^[A-Z0-9_]{3,60}$/.test(e.message) ? e.message : "ACTION_FAILED";
    return fail(code, 500);
  }
}
