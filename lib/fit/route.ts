// Pure FIT URL rules, used by proxy.ts before rendering (no data access).
import { brandBySlug, findModel, isKind, modelByKey } from "./reference.ts";
import { modelPath } from "./content.ts";

export function fitRoute(path: string, params: URLSearchParams): { redirect?: string; notFound?: boolean } {
  const parts = path.split("/").filter(Boolean); // ["fit", ...]
  if (parts.length === 1) {
    const m = params.get("model");
    if (!m) return {};
    const model = modelByKey(m);
    if (!model) return {};
    const kind = params.get("kind");
    return { redirect: modelPath(model) + (kind && isKind(kind) ? "?kind=" + kind : "") };
  }
  if (parts[1] === "accessories") return parts.length === 3 && isKind(parts[2].replace(/-/g, "_")) ? {} : { notFound: true };
  if (!brandBySlug(parts[1])) return { notFound: true };
  if (parts.length === 2) return {};
  if (!findModel(parts[1], parts[2])) return { notFound: true };
  if (parts.length === 3) return {};
  return parts.length === 4 && isKind(parts[3].replace(/-/g, "_")) ? {} : { notFound: true };
}
