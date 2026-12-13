import { filterCatalog, parseViewParams } from "../../../../lib/aliexpress/catalog-view";
import { getStoredSnapshot, storeConfigured } from "../../../../lib/catalog-store/server";
import { productDisplayTitle } from "../../../../lib/dealpilot/product-titles";
import { allowRequest } from "../../../../lib/dealpilot/rate-limit";
import { previewQuery, SEARCH_PREVIEW_LIMIT, type SearchPreviewProduct } from "../../../../lib/dealpilot/search-preview";
import { safeOfferUrl } from "../../../../lib/providers/offers";
import { getOfferPage } from "../../../../lib/providers/server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function GET(request: Request) {
  const q = previewQuery(new URL(request.url).searchParams.get("q") ?? "");
  if (!q || !storeConfigured()) return Response.json({ products: [] }, { headers });

  // Bound catalog-preview work independently of the unchanged full search. No live seller calls.
  if (!allowRequest("catalog-search-preview", 180))
    return Response.json({ products: [] }, { status: 429, headers: { ...headers, "Retry-After": "60" } });
  const [local, abroad] = await Promise.all([
    getOfferPage({ q }, SEARCH_PREVIEW_LIMIT),
    getStoredSnapshot().catch(() => null),
  ]);
  const israel = local.items.filter((offer) => safeOfferUrl(offer)).map<SearchPreviewProduct>((offer) =>
    ({ id: offer.external_id, title: offer.name, provider: "ksp" }));
  const imports = abroad
    ? filterCatalog(abroad.items, parseViewParams({ q }, []), SEARCH_PREVIEW_LIMIT).items
      .filter((item) => /^\d{4,24}$/.test(item.id)).map<SearchPreviewProduct>((item) =>
        ({ id: item.id, title: productDisplayTitle(item.title), provider: "aliexpress" }))
    : [];
  // Alternate the two sources so a busy catalog does not occupy every slot.
  const products = Array.from({ length: SEARCH_PREVIEW_LIMIT }, (_, i) => [israel[i], imports[i]])
    .flat().filter((p): p is SearchPreviewProduct => Boolean(p)).slice(0, SEARCH_PREVIEW_LIMIT);
  return Response.json({ products }, { headers });
}
