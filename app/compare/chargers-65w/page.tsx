import Link from "next/link";
import { getCatalog } from "../../../lib/aliexpress/catalog";
import { productDisplayTitle } from "../../../lib/dealpilot/product-titles";
import { identifyListedBrand } from "../../../lib/dealpilot/brands";
import { formatMoney } from "../../../lib/dealpilot/urls";
import { freshnessLabel } from "../../../lib/catalog-store/price-view";
import { chargerChoices } from "../../../lib/preflight/catalog-matches";
import { PublicShell } from "../../public-shell";
import { CostCalc } from "../../_preflight/cost-calc";
import { getUsdRate } from "../../../lib/dealpilot/fx";

import { ComparisonTable } from "./comparison-table";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "השוואת מטעני USB-C 65W לקנייה בישראל | DealPilot",
  description: "השוואת מטעני 65W ממותגים, מחירים בשקלים וזמן הבדיקה, עם מדריך לבחירת תקע וכבל ומחשבון לקנייה מחו״ל.",
  alternates: { canonical: "/compare/chargers-65w" },
};

export default async function ChargersComparison() {
  const [catalog, rate] = await Promise.all([getCatalog(), getUsdRate()]);
  const items = chargerChoices(catalog.items);
  return <PublicShell>
    <main id="main" className="fp-wrap fp-mission">
      <header className="fp-page-title">
        <h1>השוואת מטעני USB-C בהספק 65W</h1>
        <p className="fp-lead">בדקו שלושה דברים לפני בחירה: ההספק שהמחשב צריך, ההספק בכל יציאה כשמחברים כמה מכשירים, וסוג התקע בגרסה שתזמינו.</p>
      </header>
      <section className="fp-calc">
        <h2>מחיר ובדיקות לפני קנייה</h2>
        <p>נבדקו סוג המוצר וההספק בכותרת המקורית של ההצעה. מחיר הספק עשוי להתייחס לגרסה מסוימת. את התקע, המשלוח, תכולת האריזה והאחריות בודקים לפי הגרסה שבוחרים בקופה.</p>
        {items.length ? <ComparisonTable rows={items.map((item) => ({
          id: item.id,
          name: productDisplayTitle(item.title, identifyListedBrand(item)?.name ?? null),
          supplierTitle: item.title,
          price: item.price ? formatMoney(item.price, item.currency) : null,
          freshness: freshnessLabel(item.priceObservedAt),
        }))}/> : <p>אין כרגע הצעות שעברו את סינון עמוד ההשוואה.</p>}
        <p className="fp-fine">קנייה דרך קישור שותפים עשויה לזכות אותנו בעמלה. <Link href="/disclosure">גילוי נאות</Link></p>
      </section>
      <CostCalc apiPriceILS={null} accessories={[]} israelPrices={[]} usdRate={rate} />
      <section className="fp-calc">
        <h2>מדריכים לבחירת מטען</h2>
        <ul>
          <li><Link href="/guides/charger-65w-devices">מטען 65W למחשב ולטלפון</Link></li>
          <li><Link href="/guides/charger-65w-box">כבל, תקע ותכולת האריזה</Link></li>
          <li><Link href="/guides/charger-65w-israel">השוואת קנייה בחו״ל ובישראל</Link></li>
        </ul>
        <Link href="/autopilot?t=charger">התאימו תוכנית קנייה לטלפון שלכם</Link>
      </section>
    </main>
  </PublicShell>;
}
