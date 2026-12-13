import { listingProductType } from "./product-titles.ts";

export function comparisonType(title: string): string | null {
  if (/^\s*(?:אוזניות)(?:\s|$)|^\s*(?:headphones|earbuds|headset)\b/i.test(title)) return "אוזניות";
  if (/^\s*שואב(?:\s|$)|^\s*robot vacuum\b/i.test(title)) return "שואב";
  return listingProductType(title);
}

function gtinChecksum(value: string): boolean {
  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value) || /^0+$/.test(value)) return false;
  let sum = 0;
  for (let i = value.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) sum += Number(value[i]) * weight;
  return (10 - sum % 10) % 10 === Number(value.at(-1));
}

export function listingBarcode(...fields: (string | null | undefined)[]): string | null {
  const values = new Set<string>();
  for (const field of fields) {
    for (const match of (field ?? "").matchAll(/(?:\b(?:EAN(?:-13)?|GTIN(?:-?(?:8|12|13|14))?|UPC(?:-A)?)\b|ברקוד)\s*[:#-]?\s*(\d{8,14})(?!\d)/gi))
      values.add(match[1]);
  }
  if (values.size !== 1) return null;
  const value = Array.from(values)[0];
  return gtinChecksum(value) ? value : null;
}

// A shared code can describe the base product inside a bundle or refurbished listing. Do not collect those.
export function sameRetailUnit(a: { title: string; code: string | null }, b: { title: string; code: string | null }) {
  const variantRisk = /(?:מחודש|יד שנייה|אריזה פתוחה|מתצוגה|חבילה|מארז(?:\s+של)?\s*\d|\d+\s*(?:יחידות(?=\s|$)|(?:pack|pcs)\b)|\bbundle\b|\b(?:refurbished|renewed|used|open[ -]box)\b)/i;
  const typeA = comparisonType(a.title), typeB = comparisonType(b.title);
  if (typeA && typeB && typeA !== typeB) return false;
  return Boolean(a.code && b.code && a.code.padStart(14, "0") === b.code.padStart(14, "0") &&
    !variantRisk.test(a.title) && !variantRisk.test(b.title));
}
