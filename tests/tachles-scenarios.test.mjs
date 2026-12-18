import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { routeIntent } from "../lib/tachles/intent.ts";
import { visibleTypes } from "../lib/preflight/index.ts";

// 20 realistic customer requests, routed with PRODUCTION visibility (draft templates hidden).
// Requests with no reliable engine must degrade to a catalog search, never to a made-up answer.
const scenarios = JSON.parse(readFileSync(new URL("./fixtures/scenarios.json", import.meta.url), "utf8"));
const prod = visibleTypes({ NODE_ENV: "production" });

test("20 customer scenarios route to the right engine or degrade honestly", () => {
  assert.equal(scenarios.length, 20);
  for (const s of scenarios) {
    const r = routeIntent(s.q, prod);
    assert.equal(r.engine, s.engine, s.q + " → " + r.engine + " " + r.href);
    assert.ok(decodeURIComponent(r.href).startsWith(decodeURIComponent(s.href)), s.q + " → " + r.href);
    assert.ok(r.reasons.length > 0, "every route explains itself: " + s.q);
  }
});
