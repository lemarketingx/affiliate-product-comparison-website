import { NextResponse, after } from "next/server";
import { getPublicOffers, recordOfferClick } from "../../../../lib/providers/server";
import { safeOfferUrl } from "../../../../lib/providers/offers";
import { safeSource } from "../../../../lib/dealpilot/tracking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

// Redirects only to the stored affiliate link of a published KSP offer. Never to a visitor-supplied URL.
export async function GET(request: Request, context: { params: Promise<{ uin: string }> }) {
  const { uin } = await context.params;
  if (!/^\d{4,12}$/.test(uin)) return new Response("Not found", { status: 404, headers: noStore });
  const offer = (await getPublicOffers()).find((o) => o.external_id === uin);
  const url = offer ? safeOfferUrl(offer) : null;
  if (!url) return new Response("Not found", { status: 404, headers: noStore });
  const params = new URL(request.url).searchParams;
  const source = safeSource(params.get("source"));
  const placement = params.get("placement");
  const page = placement && ["home", "israel", "fit", "deals"].includes(placement) ? "/go/ksp/" + placement : "/go/ksp";
  try { after(() => recordOfferClick(uin, source, page)); } catch { void recordOfferClick(uin, source, page); }
  const response = NextResponse.redirect(url, 307);
  response.headers.set("Cache-Control", "no-store, max-age=0");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
