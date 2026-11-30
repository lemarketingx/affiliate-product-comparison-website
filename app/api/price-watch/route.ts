import { getCatalog } from "../../../lib/aliexpress/catalog";
import { priceObservation } from "../../../lib/dealpilot/price-watch-server";
import { PRODUCT_ID, WATCH_LIMIT } from "../../../lib/dealpilot/price-watch";

const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

export async function GET(request: Request) {
  const ids = new URL(request.url).searchParams.get("ids")?.split(",") ?? [];
  if (!ids.length || ids.length > WATCH_LIMIT || ids.some((id) => !PRODUCT_ID.test(id))) {
    return Response.json({ code: "INVALID_PRODUCTS" }, { status: 400, headers });
  }
  const catalog = await getCatalog({ waitMs: 0 });
  if (!catalog.available || catalog.warming || catalog.source !== "store") {
    return Response.json({ code: "UNAVAILABLE" }, { status: 503, headers });
  }
  const requested = new Set(ids);
  const prices = catalog.items.filter((item) => requested.has(item.id)).flatMap((item) => {
    const observed = priceObservation(item);
    return observed ? [observed] : [];
  });
  return Response.json({ prices }, { headers });
}
