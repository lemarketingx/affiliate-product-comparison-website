import test from "node:test";
import assert from "node:assert/strict";
import { SPEC_SCHEMAS, validateAttrs, checkRequirement, checkAll, schemaFor } from "../lib/tachles/specs.ts";

test("schemas are well formed: unique keys, enums have values, ranges are sane", () => {
  const cats = new Set();
  for (const s of SPEC_SCHEMAS) {
    assert.ok(!cats.has(s.category)); cats.add(s.category);
    assert.match(s.category, /^[a-z0-9-]{2,40}$/); // same shape the database enforces
    const keys = new Set();
    for (const f of s.fields) {
      assert.ok(!keys.has(f.key), s.category + "." + f.key); keys.add(f.key);
      if (f.type === "enum") assert.ok(f.values?.length >= 2);
      if (f.min !== undefined && f.max !== undefined) assert.ok(f.min < f.max);
    }
  }
});

test("validation rejects invented fields, wrong types, bad enum values and out-of-range numbers", () => {
  assert.equal(validateAttrs("camera-wireless", { power: "solar", resolution_mp: 4, needs_subscription: false }).ok, true);
  const bad = validateAttrs("camera-wireless", { power: "magic", resolution_mp: "4", waterproof_ip: 900, coolness: 10 });
  assert.deepEqual(bad.issues.map((i) => i.problem).sort(), ["bad_value", "out_of_range", "unknown_field", "wrong_type"]);
  assert.equal(validateAttrs("no-such-category", {}).ok, false);
  assert.equal(validateAttrs("nvr", { codec: ["h265", "av1"] }).ok, false);
  assert.equal(validateAttrs("nvr", { max_disk_tb: NaN }).ok, false);
});

test("requirements: missing data is unknown, never met", () => {
  const cam = { power: "solar", max_sd_gb: 128, needs_subscription: false };
  assert.equal(checkRequirement(cam, { key: "power", op: "eq", value: "solar" }), "met");
  assert.equal(checkRequirement(cam, { key: "power", op: "eq", value: "mains" }), "unmet");
  assert.equal(checkRequirement(cam, { key: "max_sd_gb", op: "gte", value: 256 }), "unmet");
  assert.equal(checkRequirement(cam, { key: "resolution_mp", op: "gte", value: 4 }), "unknown");
  assert.equal(checkRequirement(cam, { key: "needs_subscription", op: "is_false" }), "met");
  assert.equal(checkRequirement({ codec: ["h265"] }, { key: "codec", op: "includes", value: "h264" }), "unmet");
  assert.equal(checkRequirement({ max_sd_gb: "128" }, { key: "max_sd_gb", op: "gte", value: 64 }), "unknown"); // wrong type is not trusted
  assert.equal(checkAll(cam, [{ key: "power", op: "eq", value: "solar" }, { key: "resolution_mp", op: "gte", value: 4 }]), "unknown");
  assert.equal(checkAll(cam, [{ key: "power", op: "eq", value: "mains" }, { key: "resolution_mp", op: "gte", value: 4 }]), "unmet");
  assert.equal(checkAll(cam, []), "met");
});

test("category labels exist for every schema (admin and UI use them)", () => {
  for (const s of SPEC_SCHEMAS) assert.ok(s.label && schemaFor(s.category));
});
