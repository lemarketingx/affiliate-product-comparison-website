import { demoPurchaseResponse, isDemo } from "../../../../lib/preview-mode";
import { after, NextResponse } from "next/server";
import { getPublicPromotions } from "../../../../lib/aliexpress/banners";
import { campaignPurchaseLink, campaignSourceLink, campaignWindow } from "../../../../lib/aliexpress/promo-parse";
import { recordStoredClick } from "../../../../lib/catalog-store/server";
import { isAutomatedClick } from "../../../../lib/click-filter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" };

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  if (isDemo()) return demoPurchaseResponse();
  const { id } = await context.params;
  if (!/^\d{4,24}$/.test(id)) return new Response("Not found", { status: 404, headers });
  const { campaigns } = await getPublicPromotions(12_000);
  const now = Date.now();
  const direct = new URL(request.url).searchParams.get("link") === "source";
  for (const campaign of campaigns) {
    if (!campaignWindow(campaign, now)) continue;
    const product = campaign.products.find((product) => product.id === id);
    const destination = product && (direct ? campaignSourceLink(product) : campaignPurchaseLink(product));
    if (!destination) continue;
    if (!isAutomatedClick(request)) after(() => recordStoredClick(id, "catalog", direct ? "/go/promotions-source" : "/go/promotions"));
    const response = NextResponse.redirect(destination, 307);
    for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
    return response;
  }
  return new Response("Promotion unavailable", { status: 404, headers });
}
