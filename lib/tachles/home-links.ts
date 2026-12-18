// Loaded lazily by the HOME page: pulls the FIT reference data, which the rest of HOME does not need.
import { FIT_MODELS, modelKey } from "../fit/reference.ts";
import { modelPath } from "../fit/content.ts";
import { findFitModel } from "./intent.ts";
import type { HomeItem } from "./home.ts";

/** A FIT model page for an item whose name/model is a reference model. Deterministic: no AI, no guessing. */
export function fitLinkFor(i: Pick<HomeItem, "name" | "model">): string | null {
  // The name and the model field often repeat each other ("S8 Pro Ultra" / "S8 Pro Ultra"): try each alone first.
  for (const text of [i.name, i.model, `${i.name} ${i.model}`]) {
    const r = findFitModel(text);
    if (!r.key || r.ambiguous) continue;
    const m = FIT_MODELS.find((x) => modelKey(x) === r.key);
    if (m) return modelPath(m);
  }
  return null;
}
