// Safety gate for .github/workflows/preview-deploy.yml. Runs BEFORE anything is uploaded to Vercel.
// Pure decision functions (unit tested, tests/preview-guard.test.mjs) plus a small CLI that talks to the Vercel REST API.
// It never prints the token. It refuses to continue unless: the token belongs to the expected account/team, the project is
// ours (or is created here), it has no Git connection, it carries no environment variable besides our two flags, and
// Vercel Authentication covers preview deployments. The env marker TACHLES_PREVIEW_PROJECT=1 is how "ours" is recognised.
import { appendFileSync } from "node:fs";

export const MARKER = "TACHLES_PREVIEW_PROJECT";
export const ALLOWED_ENV_KEYS = new Set([MARKER, "DEALPILOT_DEMO_MODE"]);
export const PROTECTED_TYPES = new Set(["preview", "all", "all_except_custom_domains", "prod_deployment_urls_and_all_previews"]);
export const FEATURE_BRANCH = "feature/tachles-2-discovery-mvp";

export function checkRef(ref) {
  return ref === `refs/heads/${FEATURE_BRANCH}` ? { ok: true } : { ok: false, reason: `only ${FEATURE_BRANCH} may deploy (got ${ref})` };
}
export function checkProjectName(name) {
  if (!/^[a-z0-9][a-z0-9-]{2,40}$/.test(name ?? "")) return { ok: false, reason: "invalid project name" };
  if (/finzo|mortgai|kesher|mortgage/.test(name)) return { ok: false, reason: "project name belongs to another site" };
  return { ok: true };
}
export function protectionOk(project) {
  return PROTECTED_TYPES.has(project?.ssoProtection?.deploymentType);
}
/** Decide whether an EXISTING project may be used. */
export function classifyExistingProject(project, envKeys) {
  if (project?.link) return { ok: false, reason: "project is connected to Git; refusing (it could build from main)" };
  if (!envKeys.includes(MARKER)) return { ok: false, reason: `project exists but is not marked as ours (missing env ${MARKER}=1). Delete it or add that variable yourself, then re-run` };
  const extra = envKeys.filter((k) => !ALLOWED_ENV_KEYS.has(k));
  if (extra.length) return { ok: false, reason: `project has unexpected environment variables (${extra.join(", ")}); a preview must carry no secrets` };
  return { ok: true };
}
export function scopeOk(expected, user, teams) {
  if (!expected) return { ok: false, reason: "repository variable VERCEL_EXPECTED_SCOPE is not set" };
  if (user?.username === expected) return { ok: true, teamId: null };
  const t = (teams ?? []).find((x) => x.slug === expected);
  return t ? { ok: true, teamId: t.id } : { ok: false, reason: "the token does not belong to the expected Vercel account or team" };
}
/** Vercel makes a project's FIRST deployment a production one (docs: the first deployment of a new project is always production).
 *  So the first deployment of this isolated project is a deliberate, empty placeholder, uploaded only while protection covers
 *  PRODUCTION too (type "all"). Every real upload after that is a preview. */
export const BOOTSTRAP_PROTECTION = "all";
export const needsBootstrap = (deployments) => Array.isArray(deployments) && deployments.length === 0;
export function bootstrapBody(name, projectId) {
  return { name, project: projectId, target: "production", projectSettings: { framework: null },
    files: [{ file: "index.html", data: "<!doctype html><title>placeholder</title><p>Isolated preview project. Intentionally empty.</p>", encoding: "utf-8" }] };
}
export function bootstrapAllowed(project, envKeys) {
  if (project?.ssoProtection?.deploymentType !== BOOTSTRAP_PROTECTION) return { ok: false, reason: "bootstrap needs Vercel Authentication on ALL deployments (production included)" };
  if (project?.link) return { ok: false, reason: "project is connected to Git" };
  if (!envKeys.includes(MARKER)) return { ok: false, reason: "project is not marked as ours" };
  return { ok: true };
}
export function deploymentIsPreview(d) { return d?.target == null || d.target === "preview"; }

async function api(token, path, init = {}) {
  const r = await fetch("https://api.vercel.com" + path, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  const body = await r.json().catch(() => ({}));
  return { status: r.status, body };
}
const fail = (m) => { console.error("::error::" + m); process.exit(1); };

async function main() {
  const token = process.env.VERCEL_TOKEN, name = process.env.PROJECT || "tachles-preview", expected = process.env.VERCEL_EXPECTED_SCOPE;
  if (!token) fail("VERCEL_TOKEN is missing");
  const ref = checkRef(process.env.GITHUB_REF); if (!ref.ok) fail(ref.reason);
  const nm = checkProjectName(name); if (!nm.ok) fail(nm.reason);
  const u = await api(token, "/v2/user"); if (u.status !== 200) fail("token rejected by Vercel (" + u.status + ")");
  const t = await api(token, "/v2/teams?limit=100");
  const scope = scopeOk(expected, u.body.user, t.body.teams); if (!scope.ok) fail(scope.reason);
  const q = scope.teamId ? `?teamId=${scope.teamId}` : "";
  const accountId = scope.teamId ?? u.body.user.id;
  let p = await api(token, `/v9/projects/${name}${q}`);
  if (p.status === 404) {
    const c = await api(token, `/v11/projects${q}`, { method: "POST", body: JSON.stringify({ name, framework: "nextjs",
      ssoProtection: { deploymentType: BOOTSTRAP_PROTECTION },
      environmentVariables: [{ key: MARKER, value: "1", type: "plain", target: ["preview"] }, { key: "DEALPILOT_DEMO_MODE", value: "1", type: "plain", target: ["preview"] }] }) });
    if (c.status >= 300) fail("could not create the project (" + c.status + ")");
    console.log("created project " + name);
    p = await api(token, `/v9/projects/${name}${q}`);
  } else if (p.status !== 200) fail("cannot read the project (" + p.status + ")");
  const e = await api(token, `/v9/projects/${p.body.id}/env${q}`);
  const keys = (e.body.envs ?? []).map((x) => x.key);
  const own = classifyExistingProject(p.body, keys); if (!own.ok) fail(own.reason);
  if (!protectionOk(p.body)) {
    const s = await api(token, `/v9/projects/${p.body.id}${q}`, { method: "PATCH", body: JSON.stringify({ ssoProtection: { deploymentType: "all_except_custom_domains" } }) });
    if (s.status !== 200) fail("could not enable Vercel Authentication (" + s.status + ")");
  }
  const v = await api(token, `/v9/projects/${p.body.id}${q}`);
  if (!protectionOk(v.body)) fail("Vercel Authentication is NOT active for previews; nothing was uploaded");
  const ds = await api(token, `/v6/deployments?projectId=${p.body.id}&limit=1${q ? "&" + q.slice(1) : ""}`);
  if (ds.status !== 200) fail("cannot list deployments (" + ds.status + "); refusing to guess whether this is the first one");
  if (needsBootstrap(ds.body.deployments)) {
    // First deployment would be production. Make sure production is protected, then upload ONLY the empty placeholder.
    if (v.body?.ssoProtection?.deploymentType !== BOOTSTRAP_PROTECTION) {
      const s2 = await api(token, `/v9/projects/${p.body.id}${q}`, { method: "PATCH", body: JSON.stringify({ ssoProtection: { deploymentType: BOOTSTRAP_PROTECTION } }) });
      if (s2.status !== 200) fail("could not protect production before the placeholder deployment (" + s2.status + ")");
    }
    const v2 = await api(token, `/v9/projects/${p.body.id}${q}`);
    const ba = bootstrapAllowed(v2.body, keys); if (!ba.ok) fail(ba.reason);
    const b = await api(token, `/v13/deployments${q}`, { method: "POST", body: JSON.stringify(bootstrapBody(name, p.body.id)) });
    if (b.status >= 300) fail("placeholder deployment failed (" + b.status + ")");
    console.log("bootstrap: empty protected placeholder deployed as the project's first deployment; real uploads are previews");
  }
  console.log("guard OK: scope verified, project is ours, no Git link, no extra env vars, preview protection active");
  appendFileSync(process.env.GITHUB_ENV, `VERCEL_ORG_ID=${accountId}\nVERCEL_PROJECT_ID=${p.body.id}\nVERCEL_TEAM_QS=${q}\n`);
}
if (process.argv[1]?.endsWith("preview-guard.mjs") && process.argv[2] === "run") main();
if (process.argv[1]?.endsWith("preview-guard.mjs") && process.argv[2] === "verify-deployment") {
  const { VERCEL_TOKEN: token, DEPLOY_URL: url, VERCEL_TEAM_QS: q = "" } = process.env;
  const host = new URL(url).host;
  const d = await api(token, `/v13/deployments/${host}${q}`);
  if (d.status !== 200) fail("cannot read the deployment (" + d.status + ")");
  if (!deploymentIsPreview(d.body)) fail("deployment target is production; refusing");
  console.log("deployment target: preview");
}
