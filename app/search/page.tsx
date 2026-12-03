import { getCatalog } from "../../lib/aliexpress/catalog";
import { categories } from "../../lib/dealpilot/categories";
import { getUsdRate } from "../../lib/dealpilot/fx";
import { BRANDS } from "../../lib/dealpilot/brands";
import { parseViewParams } from "../../lib/aliexpress/catalog-view";
import { PublicShell } from "../public-shell";
import { MarketListing } from "../market-listing";
export const dynamic = "force-dynamic";
export const metadata = { title: "חיפוש | תכל׳ס", robots: { index: false, follow: true } };
export default async function Search({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [catalog, usdRate] = await Promise.all([getCatalog(), getUsdRate()]);
  const raw = await searchParams;
  const params = parseViewParams(raw, categories.map((c) => c.slug), BRANDS.map((b) => b.slug));
  return (
    <PublicShell>
      <main id="main">
        <MarketListing base="/search" params={params} raw={raw} catalog={catalog} usdRate={usdRate}
          title={params.q ? `תוצאות עבור "${params.q}"` : "חיפוש בקטלוג"} />
      </main>
    </PublicShell>
  );
}
