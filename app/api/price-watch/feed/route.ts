import { getCatalog } from "../../../../lib/aliexpress/catalog";
import { priceObservation } from "../../../../lib/dealpilot/price-watch-server";
import { priceCents, PRODUCT_ID, VARIANT_KEY } from "../../../../lib/dealpilot/price-watch";
import { formatShekels } from "../../../../lib/dealpilot/urls";
import { siteOrigin } from "../../../../lib/site-url";

const headers = { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
const escape = (value: string) => value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "").replace(/[&<>"']/g, (part) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
})[part]!);

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("product") ?? "";
  const variant = params.get("variant") ?? "";
  const target = priceCents(params.get("target"));
  if (!PRODUCT_ID.test(id) || !VARIANT_KEY.test(variant) || !target) return new Response(null, { status: 400, headers });
  const catalog = await getCatalog({ waitMs: 0 });
  if (!catalog.available || catalog.warming || catalog.source !== "store") {
    return new Response(null, { status: 503, headers: { ...headers, "Retry-After": "300" } });
  }
  const product = catalog.items.find((item) => item.id === id);
  const observed = product && priceObservation(product);
  const link = siteOrigin() + "/products/" + id + "?via=watch";
  const name = product?.title.slice(0, 100) ?? "מעקב מחירים";
  const title = "DealPilot · " + name + " · יעד " + formatShekels(target / 100);
  const item = observed && observed.variant === variant && observed.cents <= target
    ? `<item><title>${escape("יעד המחיר הושג · " + name + " · " + formatShekels(observed.cents / 100))}</title><link>${escape(link)}</link><guid isPermaLink="false">dealpilot-${variant}-${target}</guid><pubDate>${new Date(observed.observedAt).toUTCString()}</pubDate><description>${escape(product.title + " · מחיר מוצר שנבדק, לפני משלוח ושינויי קופה.")}</description></item>`
    : "";
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${escape(title)}</title><link>${escape(link)}</link><description>התראת מחיר לגרסה המדווחת של המוצר בשקלים</description>${item}</channel></rss>`, { headers });
}
