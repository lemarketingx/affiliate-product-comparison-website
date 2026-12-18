import test from "node:test";
import assert from "node:assert/strict";
import { needsBootstrap, bootstrapBody, bootstrapAllowed, checkRef, checkProjectName, classifyExistingProject, protectionOk, scopeOk, deploymentIsPreview, MARKER } from "../scripts/preview-guard.mjs";
test("only the exact feature branch may deploy", () => {
  assert.equal(checkRef("refs/heads/feature/tachles-2-discovery-mvp").ok, true);
  for (const r of ["refs/heads/main", "refs/heads/master", "refs/heads/feature/tachles-2-discovery-mvp2", "refs/heads/claude/x", "refs/tags/v1", "refs/pull/1/merge", undefined]) assert.equal(checkRef(r).ok, false, String(r));
});
test("project names: valid, and never another site's", () => {
  assert.equal(checkProjectName("tachles-preview").ok, true);
  for (const n of ["finzo-preview", "mortgai", "kesher-x", "A", "x y", "", undefined]) assert.equal(checkProjectName(n).ok, false, String(n));
});
test("an existing project must be ours, Git-free and carry no secrets", () => {
  assert.equal(classifyExistingProject({ link: null }, [MARKER, "DEALPILOT_DEMO_MODE"]).ok, true);
  assert.equal(classifyExistingProject({ link: { type: "github" } }, [MARKER]).ok, false);
  assert.equal(classifyExistingProject({ link: null }, ["DEALPILOT_DEMO_MODE"]).ok, false, "unmarked project is not ours");
  assert.equal(classifyExistingProject({ link: null }, [MARKER, "DEALPILOT_SUPABASE_SERVICE_ROLE_KEY"]).ok, false);
  assert.equal(classifyExistingProject({ link: null }, [MARKER, "CRON_SECRET"]).ok, false);
});
test("protection must cover previews", () => {
  assert.equal(protectionOk({ ssoProtection: { deploymentType: "all_except_custom_domains" } }), true);
  assert.equal(protectionOk({ ssoProtection: { deploymentType: "prod_deployment_urls_and_all_previews" } }), true);
  assert.equal(protectionOk({ ssoProtection: null }), false);
  assert.equal(protectionOk({}), false);
});
test("the token must belong to the expected scope", () => {
  assert.equal(scopeOk("dorian", { username: "dorian" }, []).ok, true);
  assert.deepEqual(scopeOk("team-x", { username: "dorian" }, [{ slug: "team-x", id: "team_1" }]), { ok: true, teamId: "team_1" });
  assert.equal(scopeOk("other", { username: "dorian" }, [{ slug: "team-x", id: "t" }]).ok, false);
  assert.equal(scopeOk("", { username: "dorian" }, []).ok, false);
});
test("a production deployment is refused", () => {
  assert.equal(deploymentIsPreview({ target: "production" }), false);
  assert.equal(deploymentIsPreview({ target: null }), true);
  assert.equal(deploymentIsPreview({ target: "preview" }), true);
});

test("first deployment is an empty placeholder uploaded only under full protection", () => {
  assert.equal(needsBootstrap([]), true); assert.equal(needsBootstrap([{ uid: "x" }]), false); assert.equal(needsBootstrap(undefined), false);
  const b = bootstrapBody("tachles-preview", "prj_1");
  assert.equal(b.files.length, 1); assert.equal(b.files[0].file, "index.html"); assert.ok(!JSON.stringify(b).includes("DEALPILOT"));
  assert.equal(bootstrapAllowed({ ssoProtection: { deploymentType: "all_except_custom_domains" } }, ["TACHLES_PREVIEW_PROJECT"]).ok, false);
  assert.equal(bootstrapAllowed({ ssoProtection: { deploymentType: "all" } }, ["TACHLES_PREVIEW_PROJECT"]).ok, true);
  assert.equal(bootstrapAllowed({ ssoProtection: { deploymentType: "all" }, link: {} }, ["TACHLES_PREVIEW_PROJECT"]).ok, false);
  assert.equal(bootstrapAllowed({ ssoProtection: { deploymentType: "all" } }, []).ok, false);
});
