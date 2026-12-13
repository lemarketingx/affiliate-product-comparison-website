export const SEARCH_PREVIEW_LIMIT = 4;

export type SearchPreviewProduct = {
  id: string;
  title: string;
  provider: "ksp" | "aliexpress";
};

export function previewQuery(raw: string) {
  const query = raw.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  // In particular, never send punctuation-only searches to the database: it browses all offers.
  return (query.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 3 ? query : "";
}

export function previewProductHref({ provider, id }: SearchPreviewProduct) {
  return provider === "ksp" ? "/go/ksp/" + id + "?placement=search" : "/products/" + id;
}
