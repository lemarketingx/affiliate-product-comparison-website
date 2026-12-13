export type FitSearchOption = { key: string; label: string; name: string; terms: string[] };

const compact = (q: string) => q.normalize("NFKC").toLowerCase()
  .replace(/\+|פלוס/g, " plus ").replace(/[^a-z0-9\u05d0-\u05ea]+/g, "");

export function searchFitModels(options: FitSearchOption[], raw: string) {
  const q = compact(raw.slice(0, 80));
  if (q.length < 2) return [];
  return options.map((m) => {
    const variants = [m.name, m.label, ...m.terms].map(compact);
    const rank = variants.includes(q) ? 0 : variants.some((x) => x.startsWith(q)) ? 1 : variants.some((x) => x.includes(q)) ? 2 : 3;
    return { model: m, rank };
  }).filter((m) => m.rank < 3).sort((a, b) => a.rank - b.rank);
}

export function resolveFitModel(options: FitSearchOption[], query: string) {
  const results = searchFitModels(options, query);
  const exact = results.filter((x) => x.rank === 0);
  if (exact.length === 1) return exact[0].model;
  return results.length === 1 ? results[0].model : null;
}
