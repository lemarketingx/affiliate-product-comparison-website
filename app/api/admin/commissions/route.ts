import { adminSession } from "../../../../lib/dealpilot/auth";
import { allowRequest } from "../../../../lib/dealpilot/rate-limit";
import { sameRequestOrigin } from "../../../../lib/dealpilot/request-origin";
import { storeConfigured } from "../../../../lib/catalog-store/server";
import { commissionErrors, previewImport, runImport, validFx, type Fx } from "../../../../lib/commissions/server";
import type { Mapping } from "../../../../lib/reports/commission-import";

export const runtime = "nodejs";
const FIELDS = ["order_id", "product_id", "ordered_at", "status", "commission", "order_amount", "currency", "tracking_param", "item_name"];

// Admin-only commission report import. Stateless: the browser sends the file again for the final import.
// Errors are short codes; nothing from the file or the database is echoed back as an error message.
export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const fail = (code: string, status: number) => Response.json({ code }, { status, headers });
  if (!(await adminSession())) return fail("UNAUTHORIZED", 401);
  if (!sameRequestOrigin(request)) return fail("INVALID_ORIGIN", 403);
  if (!storeConfigured()) return fail("STORE_NOT_CONFIGURED", 503);
  if (!allowRequest("admin-commissions", 30)) return fail("RATE_LIMITED", 429);
  let form: FormData;
  try { form = await request.formData(); } catch { return fail("INVALID_FORM", 400); }
  try {
    const action = String(form.get("action") ?? "");
    if (action === "errors") {
      const id = Number(form.get("id"));
      if (!Number.isInteger(id) || id < 1) return fail("INVALID_ID", 400);
      return Response.json({ errors: await commissionErrors(id) }, { headers });
    }
    if (action !== "preview" && action !== "import") return fail("UNKNOWN_ACTION", 400);
    const rawProvider = form.get("provider");
    if (rawProvider !== "ksp" && rawProvider !== "aliexpress") return fail("INVALID_PROVIDER", 400);
    const provider: "ksp" | "aliexpress" = rawProvider;
    const file = form.get("file");
    if (!(file instanceof File)) return fail("NO_FILE", 400);
    if (file.size > 5_000_000) return fail("FILE_TOO_LARGE", 413);
    let mapping: Mapping | undefined;
    const rawMap = form.get("mapping");
    if (typeof rawMap === "string" && rawMap) {
      const parsed = JSON.parse(rawMap) as Record<string, unknown>;
      mapping = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (!FIELDS.includes(k)) return fail("INVALID_MAPPING", 400);
        if (v === null || v === "" || v === -1) continue;
        if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 60) return fail("INVALID_MAPPING", 400);
        (mapping as Record<string, number>)[k] = v;
      }
    }
    const cur = form.get("currency");
    const defaultCurrency: "ILS" | "USD" | undefined = cur === "ILS" || cur === "USD" ? cur : undefined;
    let fx: Fx | null = null;
    const rawFx = form.get("fx");
    if (typeof rawFx === "string" && rawFx) {
      const parsed = JSON.parse(rawFx);
      if (!validFx(parsed)) return fail("INVALID_FX", 400);
      fx = parsed;
    }
    const input = { provider, fileName: file.name || "report", bytes: Buffer.from(await file.arrayBuffer()), mapping, defaultCurrency, fx };
    if (action === "preview") return Response.json(await previewImport(input), { headers });
    return Response.json({ ok: true, result: await runImport(input) }, { headers });
  } catch (e) {
    const code = e instanceof Error && /^[A-Z0-9_]{3,60}$/.test(e.message) ? e.message : "ACTION_FAILED";
    return fail(code, code === "ACTION_FAILED" ? 500 : 400);
  }
}
