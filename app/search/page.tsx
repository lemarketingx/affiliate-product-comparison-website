import { getCatalog, type CatalogSnapshot } from "../../lib/aliexpress/catalog";
import { categories } from "../../lib/dealpilot/categories";
import { getUsdRate } from "../../lib/dealpilot/fx";
import { BRANDS } from "../../lib/dealpilot/brands";
import { parseViewParams } from "../../lib/aliexpress/catalog-view";
import { PublicShell } from "../public-shell";
import { MarketListing } from "../market-listing";
import { SearchAssist } from "../search-assist";
export const dynamic = "force-dynamic";
export const metadata = { title: "חיפוש | מה שווה", robots: { index: false, follow: true } };
export default async function Search({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const [catalog, usdRate] = raw.market === "il"
    ? [{ items: [], fetchedAt: null, available: false, partial: false } satisfies CatalogSnapshot, null] as const
    : await Promise.all([getCatalog(), getUsdRate()]);
  const params = parseViewParams(raw, categories.map((c) => c.slug), BRANDS.map((b) => b.slug));
  return (
    <PublicShell>
      <main id="main">
        <MarketListing base="/search" params={params} raw={raw} catalog={catalog} usdRate={usdRate}
          title={params.q ? `תוצאות עבור "${params.q}"` : "חיפוש בקטלוג"} />
        <SearchAssist q={params.q ?? ""} resultCount={null} />
      </main>
    </PublicShell>
  );
}
