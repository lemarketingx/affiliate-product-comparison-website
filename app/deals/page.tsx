import type { Metadata } from "next";
import { getCatalog, type CatalogSnapshot } from "../../lib/aliexpress/catalog";
import { categories } from "../../lib/dealpilot/categories";
import { getUsdRate } from "../../lib/dealpilot/fx";
import { BRANDS } from "../../lib/dealpilot/brands";
import { parseViewParams } from "../../lib/aliexpress/catalog-view";
import { PublicShell } from "../public-shell";
import { MarketListing } from "../market-listing";
const BASE_META: Metadata = {
  title: "מוצרי מותגים בישראל ומחו״ל | מה שווה",
  description: "מוצרים מחנויות בישראל (KSP) ומ־AliExpress: מחיר מהחנות, מועד העדכון, והערכת מסי יבוא כשקונים מחו״ל.",
};
/* Only the unfiltered lists are indexed. Filtered, sorted and paged views stay crawlable (follow) but out
   of the index, so tens of thousands of thin combinations never compete with the real pages. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const raw = await searchParams;
  const market = typeof raw.market === "string" ? raw.market : "";
  const extra = Object.keys(raw).filter((k) => k !== "market");
  if (market === "il") return { ...BASE_META, title: "קונים בישראל: מוצרים מ־KSP | מה שווה", alternates: { canonical: "/deals?market=il" }, ...(extra.length ? { robots: { index: false, follow: true } } : {}) };
  return { ...BASE_META, alternates: { canonical: "/deals" }, ...(extra.length || market === "abroad" ? { robots: { index: false, follow: true } } : {}) };
}
export const dynamic = "force-dynamic";
export default async function Deals({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const [catalog, usdRate] = raw.market === "il"
    ? [{ items: [], fetchedAt: null, available: false, partial: false } satisfies CatalogSnapshot, null] as const
    : await Promise.all([getCatalog(), getUsdRate()]);
  const params = parseViewParams(raw, categories.map((c) => c.slug), BRANDS.map((b) => b.slug));
  return (
    <PublicShell>
      <main id="main">
        <MarketListing base="/deals" params={params} raw={raw} catalog={catalog} usdRate={usdRate} />
      </main>
    </PublicShell>
  );
}
