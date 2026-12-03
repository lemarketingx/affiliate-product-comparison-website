import { after } from "next/server";
import { recordView } from "../../../lib/providers/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE = /^\/go(\/ksp\/(home|israel|deals|search|brand))?$/;
// Crawlers that run JavaScript name themselves (Googlebot, bingbot ...); scripts and uptime monitors are listed too.
const BOT = /bot|crawl|spider|slurp|preview|lighthouse|pingdom|monitor|curl|wget|python|node-fetch|axios/i;

/* Anonymous view counter for click-through rate. Counts only: no IP, cookie, user agent or visitor id is stored.
   Same-origin only; bots and malformed input are ignored silently (always 204). */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  // Same site only: the browser's own Sec-Fetch-Site, else the Origin host against the Host header.
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  let sameHost = false;
  try { sameHost = !!origin && new URL(origin).host === request.headers.get("host"); } catch {}
  if (site ? site !== "same-origin" : !sameHost) return done;
  if (BOT.test(request.headers.get("user-agent") ?? "")) return done;
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 200) return done;
    body = JSON.parse(text);
  } catch {
    return done;
  }
  const page = (body as { page?: unknown })?.page;
  const product = (body as { product?: unknown })?.product;
  if (typeof page !== "string" || !PAGE.test(page)) return done;
  const id = typeof product === "string" && page === "/go" && /^\d{4,24}$/.test(product) ? product : "";
  try { after(() => recordView(page, id)); } catch { await recordView(page, id); }
  return done;
}
