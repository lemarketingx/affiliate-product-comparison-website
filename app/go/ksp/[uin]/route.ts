import { demoPurchaseResponse, isDemo } from "../../../../lib/preview-mode";
import { NextResponse, after } from "next/server";
import { getPublicOfferById, recordOfferClick } from "../../../../lib/providers/server";
import { safeOfferUrl } from "../../../../lib/providers/offers";
import { safeSource } from "../../../../lib/dealpilot/tracking";
import { fitClickPage } from "../../../../lib/fit/reference";
import { isAutomatedClick } from "../../../../lib/click-filter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

// Redirects only to the stored affiliate link of a published KSP offer. Never to a visitor-supplied URL.
export async function GET(request: Request, context: { params: Promise<{ uin: string }> }) {
  if (isDemo()) return demoPurchaseResponse();
  const { uin } = await context.params;
  if (!/^\d{4,12}$/.test(uin)) return new Response("Not found", { status: 404, headers: noStore });
  const offer = await getPublicOfferById(uin);
  const url = offer ? safeOfferUrl(offer) : null;
  if (!url) return new Response("Not found", { status: 404, headers: noStore });
  const params = new URL(request.url).searchParams;
  const source = safeSource(params.get("source"));
  const placement = params.get("placement");
  // FIT clicks are counted per exact model and accessory kind, like AliExpress FIT clicks (provider = ksp).
  const page = placement === "fit" ? fitClickPage(params.get("model"), params.get("kind"))
    : placement && ["home", "israel", "deals", "search", "brand", "project"].includes(placement) ? "/go/ksp/" + placement : "/go/ksp";
  if (!isAutomatedClick(request)) {
    try { after(() => recordOfferClick(uin, source, page)); } catch { void recordOfferClick(uin, source, page); }
  }
  const response = NextResponse.redirect(url, 307);
  response.headers.set("Cache-Control", "no-store, max-age=0");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
