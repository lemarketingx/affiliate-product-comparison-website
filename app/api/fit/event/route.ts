import { after } from "next/server";
import { cleanEvent, trackFit } from "../../../../lib/fit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const BOT = /bot|crawl|spider|slurp|preview|lighthouse|pingdom|monitor|curl|wget|python|node-fetch|axios/i;

/* Anonymous FIT usage counts (view, search, no results, a model we do not list). Counts only: no IP, cookie,
   user agent or visitor id is stored. Same-origin only; bots and malformed input are ignored (always 204). */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  let sameHost = false;
  try { sameHost = !!origin && new URL(origin).host === request.headers.get("host"); } catch {}
  if (site ? site !== "same-origin" : !sameHost) return done;
  if (BOT.test(request.headers.get("user-agent") ?? "")) return done;
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 300) return done;
    body = JSON.parse(text);
  } catch {
    return done;
  }
  const e = cleanEvent(body as never);
  if (!e) return done;
  try { after(() => trackFit(e)); } catch { await trackFit(e); }
  return done;
}
