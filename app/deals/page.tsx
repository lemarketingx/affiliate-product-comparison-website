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
import { getPublicOfferPage } from "../../lib/providers/server";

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
  const market: Market = sp.market === "il" || sp.market === "abroad" ? sp.market : "all";
  const q = typeof sp.kspQ === "string" ? sp.kspQ.trim().slice(0,100) : "";
  const category = typeof sp.kspCategory === "string" ? sp.kspCategory.trim().slice(0,80) : "";
  const pageRaw = typeof sp.kspPage === "string" && /^\d+$/.test(sp.kspPage) ? Number(sp.kspPage) : 1;
  const page = Math.max(1, Math.min(10001, pageRaw));
  const pageSize = 48;
  const [abroad, local] = await Promise.all([
    market === "il" ? Promise.resolve(null) : Promise.all([getCatalog(), getUsdRate()]),
    getPublicOfferPage(market === "il" ? { page, limit: pageSize, q, category } : { limit: market === "all" ? 4 : 1 }),
  ]);
  const params = parseViewParams(sp, categories.map((c) => c.slug), BRANDS.map((b) => b.slug));
  const tabs = local.total > 0 || market === "il";
  const pages = Math.max(1, Math.ceil(local.total / pageSize));
  const localHref = (p: number) => "/deals?" + new URLSearchParams({ market: "il", ...(q ? { kspQ: q } : {}), ...(category ? { kspCategory: category } : {}), ...(p > 1 ? { kspPage: String(p) } : {}) }).toString();
  return (
    <PublicShell>
      <main id="main">
        {tabs && (
          <nav className="bl-wrap dp-market-tabs" aria-label="איפה קונים">
            {MARKETS.map(([m, label]) => <Link key={m} href={m === "all" ? "/deals" : "/deals?market=" + m} aria-current={market === m ? "page" : undefined}>{label}</Link>)}
          </nav>
        )}
        {market === "il" ? (
          <section className="bl-wrap bl-featured" aria-label="קטלוג KSP">
            <h1>קונים בישראל</h1>
            <p>מחירים מממשק השותפים מסומנים בנפרד ממחירים שאומתו בדף המוצר. בדקו מחיר סופי, מלאי ומשלוח אצל KSP.</p>
            <form action="/deals" method="get" className="dp-market-tabs" aria-label="חיפוש מוצרים בישראל">
              <input type="hidden" name="market" value="il" />
              <label>חיפוש מוצר <input name="kspQ" defaultValue={q} maxLength={100} /></label>
              <label>קטגוריה <input name="kspCategory" defaultValue={category} maxLength={80} placeholder="למשל: בית חכם" /></label>
              <button type="submit">חיפוש</button>
              {(q || category) && <Link href="/deals?market=il">ניקוי חיפוש</Link>}
            </form>
            <p>{local.total.toLocaleString("he-IL")} מוצרים · עמוד {page} מתוך {pages}</p>
            {local.items.length ? <IsraelOffers items={local.items} limit={pageSize} placement="deals" heading={false} /> :
              <p>אין מוצרים להצגה בעמוד זה. <Link href={localHref(1)}>חזרה לעמוד הראשון</Link></p>}
            <nav className="dp-market-tabs" aria-label="עמודי מוצרים בישראל">
              {page > 1 && <Link href={localHref(page - 1)}>לעמוד הקודם</Link>}
              {page < pages && <Link href={localHref(page + 1)}>לעמוד הבא</Link>}
            </nav>
          </section>
        ) : (
          <>
            {market === "all" && local.items.length > 0 && <IsraelOffers items={local.items} limit={4} placement="deals" />}
            {abroad && <CatalogBrowser snapshot={abroad[0]} usdRate={abroad[1]} params={params} base="/deals" brandFilter />}
          </>
        )}
      </main>
    </PublicShell>
  );
}
