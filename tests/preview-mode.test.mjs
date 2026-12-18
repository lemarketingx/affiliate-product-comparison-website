import test from "node:test";
import assert from "node:assert/strict";
import { previewMode, READ_ONLY_RPCS, PreviewReadOnlyError } from "../lib/preview-mode.ts";

const withEnv = (env, fn) => {
  const keep = { d: process.env.DEALPILOT_DEMO_MODE, c: process.env.DEALPILOT_PREVIEW_MODE };
  for (const k of ["DEALPILOT_DEMO_MODE", "DEALPILOT_PREVIEW_MODE"]) delete process.env[k];
  Object.assign(process.env, env);
  try { return fn(); } finally {
    for (const [k, v] of [["DEALPILOT_DEMO_MODE", keep.d], ["DEALPILOT_PREVIEW_MODE", keep.c]]) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
};

test("no flag means no preview mode", () => assert.equal(withEnv({}, previewMode), null));
test("demo and catalog flags", () => {
  assert.equal(withEnv({ DEALPILOT_DEMO_MODE: "1" }, previewMode), "demo");
  assert.equal(withEnv({ DEALPILOT_PREVIEW_MODE: "catalog" }, previewMode), "catalog");
  assert.equal(withEnv({ DEALPILOT_DEMO_MODE: "true" }, previewMode), null, "only the exact value 1 enables demo");
});
test("demo wins when both flags are set (synthetic data is the safer mode)", () =>
  assert.equal(withEnv({ DEALPILOT_DEMO_MODE: "1", DEALPILOT_PREVIEW_MODE: "catalog" }, previewMode), "demo"));
test("catalog preview allows only read functions: nothing that writes, records or syncs", () => {
  const writes = new Set(["record", "upsert", "set", "sync", "log", "start", "finish", "ingest", "decide", "track", "save", "advance", "update"]);
  for (const fn of READ_ONLY_RPCS) assert.deepEqual(fn.split("_").filter((t) => writes.has(t)), [], fn);
  for (const fn of ["dp_record_click", "dp_record_view", "dp_ingest", "dp_fit_sync", "dp_start_run", "dp_offer_upsert", "dp_report_upsert"]) assert.equal(READ_ONLY_RPCS.has(fn), false, fn);
  assert.equal(new PreviewReadOnlyError().message, "PREVIEW_READ_ONLY");
});
test("every allowed read function exists in the migrations", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const dir = new URL("../supabase/migrations/", import.meta.url);
  const sql = readdirSync(dir).map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n");
  for (const fn of READ_ONLY_RPCS) assert.match(sql, new RegExp("function\\s+(public\\.)?" + fn + "\\b"), fn);
});

test("every function allowed in catalog preview is STABLE (cannot write); dp_offer_publish_eligible is not allowed", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { readFile, readdir } = await import("node:fs/promises");
  const { READ_ONLY_RPCS } = await import("../lib/preview-mode.ts");
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role;");
  const dir = new URL("../supabase/migrations/", import.meta.url);
  for (const f of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) await db.exec(await readFile(new URL(f, dir), "utf8"));
  assert.ok(!READ_ONLY_RPCS.has("dp_offer_publish_eligible"), "that function updates and publishes offers");
  for (const fn of READ_ONLY_RPCS) {
    const r = await db.query("select provolatile from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname = $1", [fn]);
    assert.ok(r.rows.length > 0, fn + " exists");
    for (const row of r.rows) assert.equal(row.provolatile, "s", fn + " must be stable");
  }
});

test("catalog preview: only the read-only role URL is accepted; a service-role key fails closed", async () => {
  const { previewDatabaseUrl } = await import("../lib/preview-mode.ts");
  const saved = { ...process.env };
  try {
    delete process.env.DEALPILOT_PREVIEW_DATABASE_URL;
    assert.equal(previewDatabaseUrl(), null, "no URL, no preview database");
    process.env.DEALPILOT_PREVIEW_DATABASE_URL = "postgresql://postgres:x@db.example.invalid:5432/postgres";
    assert.equal(previewDatabaseUrl(), null, "the postgres superuser role is refused");
    process.env.DEALPILOT_PREVIEW_DATABASE_URL = "postgresql://service_role:x@db.example.invalid:5432/postgres";
    assert.equal(previewDatabaseUrl(), null, "service_role is refused");
    process.env.DEALPILOT_PREVIEW_DATABASE_URL = "https://dp_preview_ro:x@db.example.invalid/postgres";
    assert.equal(previewDatabaseUrl(), null, "not a postgres URL");
    process.env.DEALPILOT_PREVIEW_DATABASE_URL = "postgresql://dp_preview_ro.abcdefgh:x@pooler.example.invalid:6543/postgres";
    assert.ok(previewDatabaseUrl(), "the read-only role (also with a pooler tenant suffix) is accepted");
  } finally { process.env = saved; }
});
