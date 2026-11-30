import { getCatalog } from "../../../lib/aliexpress/catalog";
import { recordClick, safeSource } from "../../../lib/dealpilot/tracking";
import { NextResponse, after } from "next/server";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(request:Request, context:{params:Promise<{id:string}>}) {
  const {id}=await context.params;
  if (!/^\d{4,24}$/.test(id)) return new Response("Not found",{status:404,headers:{"Cache-Control":"no-store"}});
  // Redirects must not treat a cold catalog-cache miss as a missing product.
  // Browsing waits briefly, but affiliate clicks can tolerate a longer bounded wait.
  const catalog=await getCatalog({waitMs:15000});
  if (catalog.warming) return new Response("Catalog warming, please retry",{status:503,headers:{"Cache-Control":"no-store","Retry-After":"5"}});
  const product=catalog.items.find(item=>item.id===id);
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
  const page = placement === "mission" || placement === "plan" || placement === "chargers" || placement === "watch" ? "/go/" + placement : "/go";
  // Tracking failures must never turn into fictitious click data or change the destination.
  // The click is written after the response: the redirect never waits on the database.
  const clicked={id:product.id,title:product.title,category:product.category,affiliateUrl:product.affiliateUrl};
  try { after(()=>recordClick(clicked,source,page)); } catch { void recordClick(clicked,source,page); }
  const response=NextResponse.redirect(url,307);
  response.headers.set("Cache-Control","no-store, max-age=0");
  response.headers.set("Referrer-Policy","no-referrer");
  response.headers.set("X-Robots-Tag","noindex, nofollow");
  return response;
}
