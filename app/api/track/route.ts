import { projectTrack } from "../../../lib/tachles/server";
import { allowRequest } from "../../../lib/dealpilot/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Anonymous daily counters per engine/event/template. No IP, cookie, user agent or visitor id is stored.
// Allow-listed values only; same-origin only; bots, bad input and a missing table are ignored silently (204).
const TRACK_ALLOWED: Record<string, readonly string[]> = {
  entry: ["search", "no_results"],
  project: ["project_started", "budget_changed", "product_removed", "alternative_selected", "project_shared", "no_solution"],
  check: ["check_started", "check_completed", "no_results"],
  fit: ["search", "no_results"],
  home: ["home_item_added", "home_return"],
};
const BOT = /bot|crawl|spider|slurp|preview|lighthouse|pingdom|monitor|curl|wget|python|node-fetch|axios/i;

export async function POST(request: Request) {
  const done = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  let sameHost = false;
  try { sameHost = !!origin && new URL(origin).host === request.headers.get("host"); } catch {}
  if (site ? site !== "same-origin" : !sameHost) return done;
  if (BOT.test(request.headers.get("user-agent") ?? "")) return done;
  if (!allowRequest("track", 600)) return done;
  try {
    const text = await request.text();
    if (text.length > 200) return done;
    const b = JSON.parse(text) as { engine?: unknown; event?: unknown; template?: unknown };
    const engine = typeof b.engine === "string" ? b.engine : "", event = typeof b.event === "string" ? b.event : "";
    const template = typeof b.template === "string" && /^[a-z0-9-]{2,40}$/.test(b.template) ? b.template : "";
    if (!TRACK_ALLOWED[engine]?.includes(event)) return done;
    await projectTrack(engine, event, template);
  } catch { /* never surface tracking problems */ }
  return done;
}
