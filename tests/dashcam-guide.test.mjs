import test from "node:test";
import assert from "node:assert/strict";
import { DASHCAM_MODELS, DASHCAM_PLACEMENT, isDashcamPlacement } from "../lib/dealpilot/dashcam-guide.ts";

test("guide attribution is limited to the three editorial product IDs", () => {
  assert.equal(new Set(DASHCAM_MODELS.map((x) => x.id)).size, 3);
  for (const model of DASHCAM_MODELS) {
    assert.equal(isDashcamPlacement(model.id, DASHCAM_PLACEMENT), true);
    assert.equal(isDashcamPlacement(model.id, [DASHCAM_PLACEMENT]), false);
    assert.equal(new URL(model.source).hostname, "www.70mai.com");
  }
  assert.equal(isDashcamPlacement("1005000000888", DASHCAM_PLACEMENT), false);
});
