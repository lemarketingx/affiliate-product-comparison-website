import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";

const rec = new URL("../docs/recorded-migrations/mona/", import.meta.url);
const live = new URL("../supabase/migrations/", import.meta.url);

test("recorded MONA SQL is never a runnable .sql file", () => {
  assert.deepEqual(readdirSync(rec).filter((f) => f.endsWith(".sql")), []);
});
test("recorded MONA SQL is not duplicated into the live migrations folder", () => {
  const names = readdirSync(live).join("\n");
  assert.doesNotMatch(names, /mona/i);
});
test("recorded files carry the do-not-run header", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of readdirSync(rec).filter((f) => /^\d+_.*\.sql\.txt$/.test(f)))
    assert.match(readFileSync(new URL(f, rec), "utf8"), /RECORD ONLY/);
});
