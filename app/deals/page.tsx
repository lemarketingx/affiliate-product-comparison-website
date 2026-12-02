import type { Metadata } from "next";
import { getCatalog } from "../../lib/aliexpress/catalog";
import { categories } from "../../lib/dealpilot/categories";
import { getUsdRate } from "../../lib/dealpilot/fx";
import { BRANDS } from "../../lib/dealpilot/brands";
import { parseViewParams } from "../../lib/aliexpress/catalog-view";
import { PublicShell } from "../public-shell";
import CatalogBrowser from "../catalog-browser";
import Link from "next/link";
import { IsraelOffers } from "../israel-offers";
import { getPublicOffers } from "../../lib/providers/server";

type Market = "all" | "il" | "abroad";
const MARKETS: [Market, string][] = [["all", "הכל"], ["il", "קנייה בישראל"], ["abroad", "קנייה מחו״ל"]];
export const metadata: Metadata = {
  title: "מוצרי מותגים ב־AliExpress | השוואת מחירים | DealPilot",
  description: "מחפשים מוצרים של מותגים מוכרים, רואים מחירים בשקלים, בדיקות מחיר קודמות כשיש והערכת מסי יבוא לפני רכישה.",
  alternates: { canonical: "/deals" },
};
export const dynamic = "force-dynamic";
export default async function Deals({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const [catalog, usdRate, offers] = await Promise.all([getCatalog(), getUsdRate(), getPublicOffers()]);
  const params = parseViewParams(sp, categories.map((c) => c.slug), BRANDS.map((b) => b.slug));
  // Market tabs appear only when an Israeli provider has published offers; otherwise /deals is unchanged.
  const market: Market = sp.market === "il" || sp.market === "abroad" ? sp.market : "all";
  const tabs = offers.length > 0;
  return (
    <PublicShell>
      <main id="main">
        {tabs && (
          <nav className="bl-wrap dp-market-tabs" aria-label="איפה קונים">
            {MARKETS.map(([m, label]) => <Link key={m} href={m === "all" ? "/deals" : "/deals?market=" + m} aria-current={market === m ? "page" : undefined}>{label}</Link>)}
          </nav>
        )}
        {tabs && market !== "abroad" && <IsraelOffers limit={market === "il" ? 200 : 4} placement="deals" heading={market !== "il"} />}
        {(!tabs || market !== "il") && <CatalogBrowser snapshot={catalog} usdRate={usdRate} params={params} base="/deals" brandFilter />}
      </main>
    </PublicShell>
  );
}
