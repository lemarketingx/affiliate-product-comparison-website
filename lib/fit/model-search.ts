import { FIT_BRANDS, FIT_MODELS, modelKey } from "./reference.ts";

import type { FitSearchOption } from "./model-query.ts";

export const fitSearchOptions: FitSearchOption[] = FIT_MODELS.map((model) => {
  const brand = FIT_BRANDS.find((b) => b.slug === model.brand)!;
  return { key: modelKey(model), label: brand.name + " " + model.name, name: model.name,
    terms: brand.aliases.flatMap((alias) => [alias + " " + model.name, ...(model.aliases ?? []).map((x) => alias + " " + x)]) };
});
