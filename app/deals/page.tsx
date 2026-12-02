import type { Metadata } from "next";
import { getCatalog } from "../../lib/aliexpress/catalog";
import { categories } from "../../lib/dealpilot/categories";
import { getUsdRate } from "../../lib/dealpilot/fx";
import { BRANDS } from "../../lib/dealpilot/brands";
import { parseViewParams } from "../../lib/aliexpress/catalog-view";
import { PublicShell } from "../public-shell";
import { MarketListing } from "../market-listing";
export const metadata: Metadata = {
  title: "מוצרי מותגים בישראל ומחו״ל | מחירים שנבדקו | תכל׳ס",
  description: "מוצרים של מותגים מוכרים מחנויות בישראל ומ־AliExpress: מחיר שנבדק ומועד הבדיקה, והערכת מסי יבוא כשקונים מחו״ל.",
  alternates: { canonical: "/deals" },
};
export const dynamic = "force-dynamic";
export default async function Deals({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [catalog, usdRate] = await Promise.all([getCatalog(), getUsdRate()]);
  const params = parseViewParams(await searchParams, categories.map((c) => c.slug), BRANDS.map((b) => b.slug));
  return (
    <PublicShell>
      <main id="main">
        <MarketListing base="/deals" params={params} catalog={catalog} usdRate={usdRate} />
      </main>
    </PublicShell>
  );
}
