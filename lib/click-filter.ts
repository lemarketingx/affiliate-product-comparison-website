// Which requests are not a shopper's click. The visitor is still redirected; only the count is skipped.
// Nothing about the request is stored (no IP, cookie, user agent or visitor id).

// Crawlers, link previewers, monitors and scripts that name themselves. "headless" covers automated browsers.
export const BOT_UA = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor|facebookexternalhit|curl|wget|python|node-fetch|axios/i;

export function isAutomatedClick(request: Request) {
  if (request.method !== "GET") return true; // Next answers HEAD through the GET handler
  const purpose = request.headers.get("sec-purpose") ?? request.headers.get("purpose") ?? "";
  if (/prefetch|prerender|preview/i.test(purpose)) return true;
  const agent = request.headers.get("user-agent") ?? "";
  return !agent || BOT_UA.test(agent);
}
