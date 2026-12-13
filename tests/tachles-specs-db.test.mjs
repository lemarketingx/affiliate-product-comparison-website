// TACHLES 2.0 specs + project events (20261213120000_tachles_specs_events.sql). Runs the real SQL in pglite.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

async function freshDb() {
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role;");
  const dir = new URL("../supabase/migrations/", import.meta.url);
  for (const f of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) await db.exec(await readFile(new URL(f, dir), "utf8"));
  const rpc = async (fn, args) => (await db.query(`select public.${fn}($1::jsonb) as r`, [JSON.stringify(args ?? {})])).rows[0].r;
  return { db, rpc };
}
const base = { manufacturer: "TESTCO", model: "TC-100", category: "camera-wireless", attrs: { resolution_mp: 4 } };

test("a new spec is unverified; verifying needs a source URL and kind", async () => {
  const { rpc } = await freshDb();
  const { id } = await rpc("dp_spec_save", base);
  await assert.rejects(rpc("dp_spec_decide", { id, decision: "verify" }), /dp_spec_verified_needs_source/);
  const ok = await rpc("dp_spec_decide", { id, decision: "verify", source_kind: "manufacturer", source_url: "https://example.invalid/tc-100" });
  assert.equal(ok.decision, "verify");
  const [row] = await rpc("dp_spec_list", { status: "verified" });
  assert.equal(row.id, id);
  assert.ok(row.verified_at);
});

test("editing a verified spec returns it to unverified and logs the change", async () => {
  const { db, rpc } = await freshDb();
  const { id } = await rpc("dp_spec_save", base);
  await rpc("dp_spec_decide", { id, decision: "verify", source_kind: "manufacturer", source_url: "https://example.invalid/x" });
  await rpc("dp_spec_save", { id, attrs: { resolution_mp: 2 } });
  const [row] = await rpc("dp_spec_list", {});
  assert.equal(row.status, "unverified");
  assert.equal(row.verified_at, null);
  assert.equal(row.attrs.resolution_mp, 2);
  const log = (await db.query("select action from dp_spec_changes order by id")).rows.map((r) => r.action);
  assert.deepEqual(log, ["create", "verify", "edit"]);
});

test("the table itself refuses a verified row without a source (not only the function)", async () => {
  const { db } = await freshDb();
  await assert.rejects(db.query("insert into dp_product_specs (manufacturer, model, category, status) values ('A','B','cat-x','verified')"), /dp_spec_verified_needs_source/);
  await assert.rejects(db.query("insert into dp_product_specs (manufacturer, model, category, gtin) values ('A','B','cat-x','12ab')"), /gtin/);
  await assert.rejects(db.query("insert into dp_product_specs (manufacturer, model, category, source_url) values ('A','B','cat-x','http://insecure')"), /source_url/);
});

test("duplicate identity is refused; unknown spec and bad decision are errors", async () => {
  const { rpc } = await freshDb();
  await rpc("dp_spec_save", base);
  await assert.rejects(rpc("dp_spec_save", { ...base, manufacturer: "testco", model: "tc-100" }), /dp_product_specs_identity/);
  await assert.rejects(rpc("dp_spec_decide", { id: 999, decision: "reject" }), /SPEC_NOT_FOUND/);
  await assert.rejects(rpc("dp_spec_decide", { id: 1, decision: "approve" }), /BAD_DECISION/);
});

test("dispute and reject clear verification; stats count by category and status", async () => {
  const { rpc } = await freshDb();
  const a = (await rpc("dp_spec_save", base)).id;
  const b = (await rpc("dp_spec_save", { ...base, model: "TC-200" })).id;
  await rpc("dp_spec_decide", { id: a, decision: "verify", source_kind: "retailer", source_url: "https://example.invalid/a" });
  await rpc("dp_spec_decide", { id: a, decision: "dispute" });
  await rpc("dp_spec_decide", { id: b, decision: "reject" });
  const stats = await rpc("dp_spec_stats", {});
  assert.deepEqual(stats, [{ category: "camera-wireless", status: "disputed", n: 1 }, { category: "camera-wireless", status: "rejected", n: 1 }]);
});

test("project events: anonymous daily counts, strict allow-list, stats window", async () => {
  const { db, rpc } = await freshDb();
  await rpc("dp_project_track", { engine: "project", event: "project_started", template: "wireless-camera" });
  await rpc("dp_project_track", { engine: "project", event: "project_started", template: "wireless-camera" });
  await rpc("dp_project_track", { engine: "entry", event: "no_results" });
  await assert.rejects(rpc("dp_project_track", { engine: "project", event: "visitor_ip" }), /check/);
  await assert.rejects(rpc("dp_project_track", { engine: "project", event: "project_started", template: "Bad Template!" }), /check/);
  const stats = await rpc("dp_project_stats", { days: 7 });
  assert.deepEqual(stats.find((s) => s.event === "project_started"), { engine: "project", event: "project_started", template: "wireless-camera", n: 2 });
  const cols = (await db.query("select column_name from information_schema.columns where table_name='dp_project_events'")).rows.map((r) => r.column_name).sort();
  assert.deepEqual(cols, ["day", "engine", "event", "n", "template"]); // no identifier of any kind
});

test("RLS on and no access for anon/authenticated roles", async () => {
  const { db } = await freshDb();
  const rls = (await db.query("select relname, relrowsecurity from pg_class where relname in ('dp_product_specs','dp_spec_changes','dp_project_events')")).rows;
  assert.equal(rls.length, 3);
  assert.ok(rls.every((r) => r.relrowsecurity));
  const grants = (await db.query("select grantee, table_name from information_schema.role_table_grants where table_name in ('dp_product_specs','dp_spec_changes','dp_project_events') and grantee in ('anon','authenticated','PUBLIC')")).rows;
  assert.deepEqual(grants, []);
});
