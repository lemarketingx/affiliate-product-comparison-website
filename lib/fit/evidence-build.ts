// TACHLES FIT VERIFY: turns a manufacturer's own store catalog (Shopify products.json) into
// evidence records. Pure and deterministic: the same catalog always gives the same records.
// A record says: the manufacturer sells this accessory (SKU) for exactly these models.
import { detectKinds, extractModels } from "./match.ts";
import type { KindSlug } from "./reference.ts";

export type Evidence = {
  id: string; brand: string; kinds: KindSlug[]; models: string[]; excluded: string[]; partNumbers: string[];
  title: string; url: string; quote: string; source: string; checkedAt: string;
};
type ShopifyProduct = { title: string; handle: string; product_type?: string | null; body_html?: string | null; variants?: { sku?: string | null }[] };
type Source = { host: string; brand: string; name: string; checkedAt: string };

const BRAND_NAME: Record<string, string> = { roborock: "Roborock", dreame: "Dreame", xiaomi: "Xiaomi" };
// Store product types that hold robot accessories. Everything else (robots, bundles, warranty, liquids,
// stick vacuums, appliances) is skipped.
const TYPE_KIND: Record<string, KindSlug | null> = {
  "accessories": null, "point": null, "b-accessories": null, "replacement accessories": null, "": null,
  "main roller brush": "main_brush", "main brush cover": "spare_part", "dust bags": "dust_bag", "mop pads": "mop",
  "side brushes": "side_brush", "robot vacuum filter": "filter",
};
const NOT_ROBOT_ACCESSORY = /solution|detergent|liquid|refurbished|warranty|gift|cordless|stick|wet and dry|handheld|h12|h13|h14|h15|h60|f9|flexi|dyad|pool|mower|hair|air ?pursue|purifier|vacuum (?:and|&|with) mop|robot vacuum with|set robot vacuum/i;

const text = (html: string) => html.replace(/<[^>]+>/g, "\n").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/[ \t]+/g, " ");

/** Exact FIT models named in a manufacturer's list. "… series" and "all …" name no exact device and are dropped. */
export function officialModels(brand: string, list: string): string[] {
  const out = new Set<string>();
  for (const seg of list.split(/[,/;|&\n]|\band\b|\bor\b/i)) {
    if (!seg.trim() || /series|\ball\b|\bnot\b/i.test(seg)) continue;
    for (const m of extractModels(BRAND_NAME[brand] + " " + seg).models) if (m.startsWith(brand + "/")) out.add(m);
  }
  return [...out].sort();
}

export function buildEvidence(products: ShopifyProduct[], s: Source): Evidence[] {
  const byId = new Map<string, Evidence>();
  for (const p of products) {
    const type = (p.product_type ?? "").trim().toLowerCase();
    if (!(type in TYPE_KIND) || NOT_ROBOT_ACCESSORY.test(p.title)) continue;
    const body = text(p.body_html ?? "");
    const kinds = new Set<KindSlug>(detectKinds(p.title));
    if (TYPE_KIND[type]) kinds.add(TYPE_KIND[type]!);
    if (/accessor(?:y|ies)\s+(?:pack|kit)|cleaning kit|maintenance kit/i.test(p.title)) kinds.add("maintenance_kit");
    if (/brush roller|roller brush|main brush|duobrush|tricut|rubber brush/i.test(p.title)) kinds.add("main_brush");
    if (/dust bag/i.test(p.title)) kinds.add("dust_bag");
    // A brush cover is not a brush; a dust-box filter is a filter, not the box.
    if (/cover/i.test(p.title)) { kinds.delete("main_brush"); kinds.delete("side_brush"); kinds.add("spare_part"); }
    if (/box filter|bin filter/i.test(p.title)) kinds.delete("spare_part");
    if (!kinds.size) continue;
    // Models: the title's "for …" list and the body's compatibility line must agree.
    const excludedText = [...(p.title + "\n" + body).matchAll(/not compatible with\s+([^)\n.]+)/gi)].map((m) => m[1]).join(",");
    const titleFor = p.title.replace(/\(?not compatible with[^)]*\)?/gi, "").split(/\bfor\b/i).slice(1).join(" ");
    const compat = body.match(/compatib\w*(?:\s+with)?[^:\n]{0,60}:?\s*\n?\s*([^\n]+)/i)?.[1] ?? "";
    const fromTitle = officialModels(s.brand, titleFor);
    const fromBody = officialModels(s.brand, compat);
    const excluded = officialModels(s.brand, excludedText);
    let models = fromTitle.length && fromBody.length ? fromTitle.filter((m) => fromBody.includes(m)) : fromTitle.length ? fromTitle : fromBody;
    models = models.filter((m) => !excluded.includes(m));
    if (!models.length) continue;
    const partNumbers = [...new Set((p.variants ?? []).map((v) => (v.sku ?? "").trim().toUpperCase()))]
      .filter((sku) => /^[A-Z0-9][A-Z0-9-]{7,40}$/.test(sku) && /\d/.test(sku) && (/-/.test(sku) || /^\d{10,}$/.test(sku)));
    const id = s.brand + ":" + (partNumbers[0] ?? p.handle);
    const prior = byId.get(id);
    // The same SKU sold again (members' or points' price): keep the plain store page.
    if (prior && /membership|point/i.test(p.title + " " + type)) continue;
    byId.set(id, {
      id, brand: s.brand, kinds: [...kinds].sort(), models, excluded, partNumbers,
      title: p.title.trim(), url: `https://${s.host}/products/${p.handle}`,
      quote: (compat ? compat.trim() : p.title.trim()).slice(0, 300), source: s.name, checkedAt: s.checkedAt,
    });
  }
  return [...byId.values()];
}
