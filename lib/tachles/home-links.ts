// Loaded lazily by the HOME page: pulls the FIT reference data, which the rest of HOME does not need.
import { FIT_MODELS, modelKey } from "../fit/reference.ts";
import { modelPath } from "../fit/content.ts";
import { findFitModel } from "./intent.ts";
import type { HomeItem } from "./home.ts";

/** A FIT model page for an item whose name/model is a reference model. Deterministic: no AI, no guessing. */
export function fitLinkFor(i: Pick<HomeItem, "name" | "model">): string | null {
  const r = findFitModel(`${i.name} ${i.model}`);
  if (!r.key || r.ambiguous) return null;
  const m = FIT_MODELS.find((x) => modelKey(x) === r.key);
  return m ? modelPath(m) : null;
}
