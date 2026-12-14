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
