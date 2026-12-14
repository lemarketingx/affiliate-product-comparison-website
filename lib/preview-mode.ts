/**
 * Preview modes (never both, never in production data paths unless explicitly enabled):
 *  - "demo":    synthetic in-process data (pglite), no network, no Supabase, no secrets. DEALPILOT_DEMO_MODE=1
 *  - "catalog": read-only view of a real catalog database; every write RPC is refused,
 *               admin/OAuth is off, no clicks or views are recorded. DEALPILOT_PREVIEW_MODE=catalog
 */
export type PreviewMode = "demo" | "catalog" | null;

export function previewMode(): PreviewMode {
  if (process.env.DEALPILOT_DEMO_MODE === "1") return "demo";
  if (process.env.DEALPILOT_PREVIEW_MODE === "catalog") return "catalog";
  return null;
}

export const isDemo = () => previewMode() === "demo";
export const isCatalogPreview = () => previewMode() === "catalog";

/** SQL functions that only read. Anything else is refused in catalog preview. */
export const READ_ONLY_RPCS: ReadonlySet<string> = new Set([
  "dp_catalog", "dp_offers_public_page", "dp_offers_public_facets", "dp_price_history", "dp_fit_candidates",
  "dp_active_campaign", "dp_fit_decisions_list",
]);

export class PreviewReadOnlyError extends Error {
  constructor() { super("PREVIEW_READ_ONLY"); }
}

/** Demo: purchase redirects never leave the site and nothing is recorded. */
export function demoPurchaseResponse(): Response {
  const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>הדגמה</title></head><body style="font-family:sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem"><h1>זו סביבת הדגמה</h1><p>המוצר, המחיר והקישור כאן הם נתוני הדגמה. אין מעבר לחנות ואין רכישה.</p><p><a href="/">חזרה לדף הבית</a></p></body></html>`;
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
}

export function previewDatabaseUrl() {
  const u = process.env.DEALPILOT_PREVIEW_DATABASE_URL?.trim();
  if (!u) return null;
  try {
    const parsed = new URL(u);
    if (!/^postgres(ql)?:$/.test(parsed.protocol)) return null;
    // The URL must name the read-only role. Anything else (postgres, service_role...) is refused.
    if (!/^dp_preview_ro(\.[a-z0-9]+)?$/.test(decodeURIComponent(parsed.username))) return null;
    return u;
  } catch {
    return null;
  }
}

