// Manufacturer-backed model-level accessory references. Not a verification of third-party listings.
export const accessoryGroups = [
  { brand: "Roborock", models: ["S7", "S8", "S8+", "S8 Pro Ultra", "S7 Max Ultra"], accessory: "פילטר רחיץ", query: "washable filter", source: "https://us.roborock.com/pages/roborock-store", checkedAt: "2026-12-02" },
  { brand: "Dreame", models: ["L10s Ultra"], accessory: "ערכת תחזוקה", query: "accessory cleaning kit", source: "https://www.dreametech.com/products/accessory-kit-for-dreamebot-l10s-ultra", checkedAt: "2026-12-02" },
  { brand: "Xiaomi", models: ["S10", "S12", "T12", "X20", "S40 Pro"], accessory: "פילטר", query: "replacement filter", source: "https://www.mi.com/global/support/faq/details/KA-709864/", checkedAt: "2026-12-02" },
] as const;

const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();

export function findAccessories(brand: string, model: string) {
  return accessoryGroups.filter(group =>
    normalize(group.brand) === normalize(brand) &&
    group.models.some(value => normalize(value) === normalize(model))
  ).map(group => ({
    brand: group.brand, model: model.trim(), accessory: group.accessory,
    search: [group.brand, model.trim(), group.query].join(" "),
    source: group.source, checkedAt: group.checkedAt,
    listingVerified: false as const
  }));
}
