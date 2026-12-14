// End-to-end of the admin import flow without a browser: the same planner and chunk runner the screen uses,
// the same parser as /api/admin/providers, and the REAL dp_offer_upsert SQL in pglite.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { planKspImport, parseKspImport, parseKspPriceUpdate } from "../lib/providers/ksp/import.ts";
import { runChunks, errorsCsv } from "../lib/providers/ksp/run-import.ts";

async function freshDb() {
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role;");
  const dir = new URL("../supabase/migrations/", import.meta.url);
  for (const f of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) await db.exec(await readFile(new URL(f, dir), "utf8"));
  const rpc = async (fn, args) => (await db.query(`select public.${fn}($1::jsonb) as r`, [JSON.stringify(args)])).rows[0].r;
  return { db, rpc };
}
const csv = (n, mut = (i, l) => l) => "uin,name,price,url\n" + Array.from({ length: n }, (_, i) => mut(i, `${10000 + i},מוצר בדיקה ${i} דגם X${i},${20 + (i % 80)},https://ksp.co.il/appkey/22461/item/${10000 + i}`)).join("\n");

// The route handler's logic, minus HTTP/auth: parse the chunk, validate, save valid rows.
const server = (rpc, hooks = {}) => async (body) => {
  hooks.calls = (hooks.calls ?? 0) + 1;
  if (hooks.fail?.(hooks.calls)) throw new Error("NETWORK");
  if (body.action === "preview") return { ...parseKspImport(body.text) };
  if (body.action === "import") {
    const r = parseKspImport(body.text, { verifiedNow: body.verifiedNow });
    const saved = r.items.length ? await rpc("dp_offer_upsert", { provider: "ksp", data_source: "json", items: r.items }) : { inserted: 0, updated: 0 };
    return { ...r, saved };
  }
  if (body.action === "prices_import") {
    const r = parseKspPriceUpdate(body.text, { verifiedNow: body.verifiedNow });
    const saved = r.items.length ? await rpc("dp_offer_update_prices", { provider: "ksp", items: r.items }) : { updated: 0, not_found: [] };
    return { ...r, saved };
  }
  throw new Error("UNKNOWN_ACTION");
};

test("5,000-row file: preview, import with 10 progress steps, duplicates, errors, DB state, performance", async () => {
  const { db, rpc } = await freshDb();
  // 5,000 rows incl. 20 duplicate UINs and 15 invalid rows (foreign link / missing name)
  const text = csv(5000, (i, l) => (i % 250 === 7 ? `${10000 + i},,5,https://evil.example/x` : i % 250 === 9 && i > 300 ? l.replace(/^\d+/, "10009") : l));
  const plan = planKspImport(text);
  assert.equal(plan.error, undefined);
  const progress = [];
  const t0 = Date.now();
  const prev = await runChunks(plan, "preview", server(rpc), { onProgress: (d, t) => progress.push([d, t]) });
  assert.equal(prev.failedAt, null);
  assert.equal(progress.at(-1)[0], progress.at(-1)[1]); // reaches 100%
  const run = await runChunks(plan, "import", server(rpc));
  const ms = Date.now() - t0;
  assert.equal(run.failedAt, null);
  const dbCount = Number((await db.query("select count(*) c from dp_provider_offers where provider='ksp'")).rows[0].c);
  assert.equal(run.saved.inserted + run.saved.updated, run.items.length);
  assert.equal(dbCount, run.items.length);
  assert.equal(run.errors.length, 20); // 5000/250 rows with the bad link
  assert.ok(plan.duplicates.length > 0);
  assert.equal(run.items.length + run.errors.length + plan.duplicates.length, 5000);
  assert.ok(ms < 60000, `performance: ${ms} ms for preview + import of 5,000 rows`);
  // every new offer is a draft until price + image checks pass (nothing is published by import)
  assert.equal(Number((await db.query("select count(*) c from dp_provider_offers where status='published'")).rows[0].c), 0);
  console.log(`5,000 rows: preview+import ${ms} ms, ${plan.chunks.length} chunks, saved ${dbCount}, errors ${run.errors.length}, duplicates ${plan.duplicates.length}`);
});

test("partial failure: chunk 4 fails twice, run stops, saved rows stay, resume from chunk 4 finishes with no duplicates in the DB", async () => {
  const { db, rpc } = await freshDb();
  const plan = planKspImport(csv(2600)); // 6 chunks
  const hooks = { fail: (call) => call === 4 || call === 5 }; // chunk index 3, first try and its retry
  const first = await runChunks(plan, "import", server(rpc, hooks));
  assert.equal(first.failedAt, 3); assert.equal(first.failure, "NETWORK"); assert.equal(first.nextChunk, 3);
  assert.equal(Number((await db.query("select count(*) c from dp_provider_offers")).rows[0].c), 1500); // chunks 0-2 saved
  const second = await runChunks(plan, "import", server(rpc, {}), { state: first });
  assert.equal(second.failedAt, null);
  assert.equal(Number((await db.query("select count(*) c from dp_provider_offers")).rows[0].c), 2600);
  assert.equal(second.saved.inserted, 2600);
  // re-running the whole import is idempotent (upsert): nothing doubles
  const again = await runChunks(plan, "import", server(rpc, {}));
  assert.equal(again.saved.updated, 2600); assert.equal(again.saved.inserted, 0);
  assert.equal(Number((await db.query("select count(*) c from dp_provider_offers")).rows[0].c), 2600);
});

test("one automatic retry hides a single transient failure", async () => {
  const { rpc } = await freshDb();
  const plan = planKspImport(csv(600));
  const r = await runChunks(plan, "import", server(rpc, { fail: (c) => c === 1 }));
  assert.equal(r.failedAt, null); assert.equal(r.saved.inserted, 600);
});

test("error report CSV: row numbers from the file, formula characters neutralised", () => {
  const out = errorsCsv([{ row: 522, field: "name", message: "=HYPERLINK(\"x\")" }, { row: 3, field: "uin", message: "חסר" }]);
  assert.ok(out.startsWith("﻿row,field,message\n"));
  assert.ok(out.includes('"522","name","\'=HYPERLINK(""x"")"'));
});

test("price-update file of 5,000 rows updates in chunks and reports unknown UINs", async () => {
  const { rpc } = await freshDb();
  await runChunks(planKspImport(csv(1200)), "import", server(rpc));
  const prices = "uin,price\n" + Array.from({ length: 1500 }, (_, i) => `${10000 + i},${50 + (i % 40)}`).join("\n");
  const r = await runChunks(planKspImport(prices), "prices_import", server(rpc));
  assert.equal(r.failedAt, null);
  assert.equal(r.saved.updated, 1200); assert.equal(r.saved.not_found.length, 300);
});
