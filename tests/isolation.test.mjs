// Guards the separation between TACHLES/DealPilot and the quarantined mortgage portal (legacy/mortgage-portal).
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const roots = ["app", "lib", "scripts", ".github", "proxy.ts", "next.config.ts", "vercel.json"];
function* walk(p) {
  if (!existsSync(p)) return;
  if (statSync(p).isFile()) { yield p; return; }
  for (const e of readdirSync(p)) yield* walk(join(p, e));
}
const files = roots.flatMap((r) => [...walk(r)]).filter((f) => /\.(ts|tsx|mjs|json|ya?ml|sh)$/.test(f));

test("live code never imports from legacy/ or references the other sites' hosts, projects or brands", () => {
  const banned = [/legacy\/mortgage-portal/, /mayfn\.co\.il/i, /finzo/i, /mortgai/i, /kesher-mortgage/i, /phteqbicnmukztozkgho/, /zbrubecqcewrlujusxct/];
  const hits = [];
  for (const f of files) {
    if (f === "proxy.ts") continue; // proxy.ts may name the blocked legacy PATHS only; checked below
    const text = readFileSync(f, "utf8");
    for (const re of banned) if (re.test(text)) hits.push(f + " ~ " + re);
  }
  assert.deepEqual(hits, []);
});

test("live code has no Supabase auth client or NEXT_PUBLIC_SUPABASE configuration", () => {
  const hits = files.filter((f) => /@supabase\/ssr|NEXT_PUBLIC_SUPABASE|SUPABASE_ANON_KEY|SUPABASE_SERVICE_KEY\b/.test(readFileSync(f, "utf8")));
  assert.deepEqual(hits, []);
});

test("only DEALPILOT_-prefixed Supabase settings are read, and no legacy route directories exist", () => {
  const env = new Set();
  for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(/process\.env\.([A-Z0-9_]*SUPABASE[A-Z0-9_]*)/g)) env.add(m[1]);
  assert.deepEqual([...env].sort(), ["DEALPILOT_SUPABASE_SERVICE_ROLE_KEY", "DEALPILOT_SUPABASE_URL"]);
  for (const dir of ["app/portal.tsx", "app/join", "app/setup", "app/sign-in", "app/reset-password", "app/r", "app/auth",
    "app/api/portal", "app/api/campaign", "app/api/referrals", "app/api/referral-visit", "app/api/setup", "app/api/website-import"])
    assert.equal(existsSync(dir), false, dir + " must stay in legacy/");
});

test("proxy still answers 404 for the old mortgage paths (defence in depth)", () => {
  const proxy = readFileSync("proxy.ts", "utf8");
  for (const p of ["/join", "/setup", "/sign-in", "/reset-password", "/r", "/auth", "/api/portal", "/api/referrals", "/api/campaign"])
    assert.ok(proxy.includes(`"${p}"`), p);
});
