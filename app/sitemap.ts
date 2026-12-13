import { DASHCAM_GUIDE_PATH } from "../lib/dealpilot/dashcam-guide";
import { GUIDES } from "../lib/preflight/guides";
import { visibility } from "../lib/preflight/approvals";
import type { MetadataRoute } from "next";
import { getCatalog } from "../lib/aliexpress/catalog";
import { identifyListedBrand } from "../lib/dealpilot/brands";
import { liveCategorySlugs } from "../lib/dealpilot/categories";

export const dynamic = "force-dynamic";

import { siteOrigin } from "../lib/site-url";
import { getFitData } from "../lib/fit/server";
import { coverage, SEO_MIN_PRODUCTS, seoIndex } from "../lib/fit/listing";
import { ACCESSORY_KINDS, FIT_MODELS, modelKey } from "../lib/fit/reference";
import { accessoriesPath, kindPath, modelPath } from "../lib/fit/content";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paths = new Set(["/", "/brands", "/deals", "/deals?market=il", "/promotions", "/categories", "/guides", "/about", "/disclosure", "/autopilot", "/missions", "/compare/chargers-65w", DASHCAM_GUIDE_PATH]);
  const guides = GUIDES.filter((guide) => visibility("guide:" + guide.slug).status === "approved");
  const guideDates = new Map(guides.map((guide) => ["/guides/" + guide.slug, guide.updatedAt]));
  for (const path of guideDates.keys()) paths.add(path);
  // Start with the destinations reviewed alongside the calculators and catalog matching.
  for (const id of ["charger", "powerbank", "dashcam", "security-recorder"]) {
    if (visibility("type:" + id).status === "approved") paths.add("/missions/" + id);
  }
  // Only pages with live catalog products get their own URLs. Never expose
  // admin, API, search queries, affiliate redirects or unlisted products.
  try {
    const catalog = await getCatalog({ waitMs: 0 });
    for (const slug of liveCategorySlugs(catalog.items)) paths.add("/categories/" + slug);
    for (const item of catalog.items) {
      if (!/^\d{4,24}$/.test(item.id)) continue;
      paths.add("/products/" + item.id);
      const brand = identifyListedBrand(item);
      if (brand) paths.add("/brands/" + brand.slug);
    }
  } catch {
    // A temporary catalog outage must not break the sitemap endpoint.
  }
  // TACHLES FIT: only pages with enough fitting products (the same rule that makes them indexable).
  try {
    const fit = await getFitData();
    if (fit.available) {
      paths.add("/fit");
      const cov = coverage(fit.listings);
      const indexed = seoIndex(fit.listings);
      const kindTotals = new Map<string, number>();
      for (const m of FIT_MODELS) {
        const c = cov.get(modelKey(m))!;
        if (indexed.has(modelKey(m))) { paths.add(modelPath(m)); paths.add("/fit/" + m.brand); }
        for (const k of ACCESSORY_KINDS) {
          kindTotals.set(k.slug, (kindTotals.get(k.slug) ?? 0) + (c.kinds[k.slug] ?? 0));
          if (indexed.has(modelKey(m) + "|" + k.slug)) paths.add(kindPath(m, k.slug));
        }
      }
      for (const k of ACCESSORY_KINDS) if ((kindTotals.get(k.slug) ?? 0) >= SEO_MIN_PRODUCTS) paths.add(accessoriesPath(k.slug));
    }
  } catch {
    // FIT data outage: the rest of the sitemap still serves.
  }
  const origin = siteOrigin();
  return [...paths].map(path => ({
    url: origin + path,
    ...(guideDates.has(path) ? { lastModified: guideDates.get(path) } : {}),
    changeFrequency: path === "/" || path === "/deals" || path === "/promotions" ? "daily" as const : "weekly" as const,
  }));
}
