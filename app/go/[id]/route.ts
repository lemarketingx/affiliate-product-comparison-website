import { demoPurchaseResponse, isDemo } from "../../../lib/preview-mode";
import { DASHCAM_PLACEMENT, isDashcamPlacement } from "../../../lib/dealpilot/dashcam-guide";
import { getCatalog } from "../../../lib/aliexpress/catalog";
import { recordClick, safeSource } from "../../../lib/dealpilot/tracking";
import { NextResponse, after } from "next/server";
import { fitListingForRedirect } from "../../../lib/fit/server";
import { fitClickPage } from "../../../lib/fit/reference";
import { isAutomatedClick } from "../../../lib/click-filter";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(request:Request, context:{params:Promise<{id:string}>}) {
  if (isDemo()) return demoPurchaseResponse();
  const {id}=await context.params;
  if (!/^\d{4,24}$/.test(id)) return new Response("Not found",{status:404,headers:{"Cache-Control":"no-store"}});
  // Redirects must not treat a cold catalog-cache miss as a missing product.
  // Browsing waits briefly, but affiliate clicks can tolerate a longer bounded wait.
  const catalog=await getCatalog({waitMs:15000});
  if (catalog.warming) return new Response("Catalog warming, please retry",{status:503,headers:{"Cache-Control":"no-store","Retry-After":"5"}});
  let product:{id:string;title:string;category:string;affiliateUrl:string|null}|undefined=catalog.items.find(item=>item.id===id);
  // TACHLES FIT (owner decision 2026-12-06): a third-party part shown on FIT is not in the public
  // catalog. Its own stored affiliate link is eligible, and only while FIT shows a match for it.
  if (!product) {
    const fit=await fitListingForRedirect(id);
    if (fit) product={id:fit.id,title:fit.title,category:"fit",affiliateUrl:fit.affiliateUrl};
  }
  // Only link returned by the affiliate API is eligible. Never accept destination URLs from the visitor.
  if (!product?.affiliateUrl) return new Response("Affiliate link unavailable",{status:404,headers:{"Cache-Control":"no-store"}});
  let url:URL;
  try {
    url=new URL(product.affiliateUrl);
    const host=url.hostname.toLowerCase();
    if (url.protocol!=="https:" || !["aliexpress.com","aliexpress.us","s.click.aliexpress.com"].some(domain=>host===domain || host.endsWith("."+domain))) throw Error("host");
  } catch {
    return new Response("Invalid destination",{status:502,headers:{"Cache-Control":"no-store"}});
  }
  const params = new URL(request.url).searchParams;
  const source = safeSource(params.get("source"));
  const placement = params.get("placement");
  // FIT clicks are counted per exact model and accessory kind; both must be known reference values.
  const page = placement === "fit"
    ? fitClickPage(params.get("model"), params.get("kind"))
    : isDashcamPlacement(id, placement) ? "/go/" + DASHCAM_PLACEMENT
      : placement && ["mission", "plan", "chargers", "watch", "promotions", "check"].includes(placement) ? "/go/" + placement : "/go";
  // Tracking failures must never turn into fictitious click data or change the destination.
  // The click is written after the response: the redirect never waits on the database.
  const clicked={id:product.id,title:product.title,category:product.category,affiliateUrl:product.affiliateUrl!};
  if (!isAutomatedClick(request)) {
    try { after(()=>recordClick(clicked,source,page)); } catch { void recordClick(clicked,source,page); }
  }
  const response=NextResponse.redirect(url,307);
  response.headers.set("Cache-Control","no-store, max-age=0");
  response.headers.set("Referrer-Policy","no-referrer");
  response.headers.set("X-Robots-Tag","noindex, nofollow");
  return response;
}
