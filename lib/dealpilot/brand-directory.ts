/**
 * One brand directory over both sources: the curated AliExpress list (BRANDS) and the brands that
 * KSP offers carry in their own `brand` field. A brand is only listed when it has products now.
 * Pure functions: callers pass the counts they already have.
 */
import { BRANDS } from "./brands.ts";

export type DirectoryBrand = {
  slug: string; name: string;
  /** Products in the AliExpress catalog / published KSP offers. */
  aliCount: number; kspCount: number; total: number;
  /** Curated brand (has a logo file and an AliExpress identity) vs a KSP-only brand. */
  curated: boolean;
};

/** URL slug of a brand name: lowercase Latin and digits, other runs become one hyphen. */
export function brandSlug(name: string): string {
  return name.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " ").replace(/[^a-z0-9֐-׿]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9֐-׿]+/g, "");

/**
 * Brands with products from either source, most products first.
 * `aliCounts`: curated slug -> AliExpress catalog count. `kspBrands`: [name, count] from the offer facets.
 */
export function buildBrandDirectory(aliCounts: ReadonlyMap<string, number>, kspBrands: readonly (readonly [string, number])[]): DirectoryBrand[] {
  const out = new Map<string, DirectoryBrand>();
  for (const b of BRANDS) {
    const aliCount = aliCounts.get(b.slug) ?? 0;
    if (aliCount > 0) out.set(b.slug, { slug: b.slug, name: b.name, aliCount, kspCount: 0, total: aliCount, curated: true });
  }
  const byNorm = new Map(BRANDS.map((b) => [norm(b.name), b]));
  for (const [rawName, count] of kspBrands) {
    const name = rawName.trim();
    if (!name || !(count > 0)) continue;
    const curated = byNorm.get(norm(name));
    const slug = curated?.slug ?? brandSlug(name);
    if (!slug) continue;
    const prev = out.get(slug);
    if (prev) { prev.kspCount += count; prev.total += count; continue; }
    out.set(slug, { slug, name: curated?.name ?? name, aliCount: 0, kspCount: count, total: count, curated: Boolean(curated) });
  }
  return [...out.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

/** The KSP brand name behind a slug (curated slugs map to their curated name), or null. */
export function kspBrandForSlug(slug: string, kspBrands: readonly (readonly [string, number])[]): string | null {
  const curated = BRANDS.find((b) => b.slug === slug);
  for (const [name] of kspBrands) {
    if (curated ? norm(name) === norm(curated.name) : brandSlug(name) === slug) return curated?.name ?? name.trim();
  }
  return null;
}
