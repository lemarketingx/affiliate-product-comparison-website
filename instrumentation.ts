// Preview safety net. In demo mode every outbound request is refused (no providers, no Supabase,
// no analytics): the demo must work with zero external services and cannot reach production.
export async function register() {
  if (process.env.NEXT_RUNTIME === "edge") return;
  if (process.env.DEALPILOT_DEMO_MODE !== "1") return;
  const original = globalThis.fetch;
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const host = (() => { try { return new URL(url, "http://local.invalid").hostname; } catch { return ""; } })();
    if (host === "local.invalid" || host === "127.0.0.1" || host === "localhost") return original(input, init);
    return new Response(JSON.stringify({ error: "DEMO_NO_NETWORK" }), { status: 503, headers: { "content-type": "application/json" } });
  };
}
