import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { ArrowUpLeft, Clock, Tag } from "lucide-react";
import { getPublicCampaignProducts } from "../../lib/aliexpress/banners";
import { getCatalog } from "../../lib/aliexpress/catalog";
import { getCouponProbe } from "../../lib/aliexpress/coupon-probe";
import { matchCampaignProducts } from "../../lib/aliexpress/promo-parse";
import { PromotionCards } from "../promotion-products";
import { PublicShell } from "../public-shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "מבצעי AliExpress לישראל | DealPilot",
  description: "קמפיינים של AliExpress ומוצרי מותגים לישראל. רואים מה בתוקף, בודקים מחיר בשקלים ועוברים לפרטי המוצר.",
  alternates: { canonical: "/promotions" },
};

const date = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });

export default async function PromotionsPage() {
  const [{ items, available, warming }, source] = await Promise.all([getCatalog(), getPublicCampaignProducts()]);
  if (process.env.VERCEL_ENV === "preview") after(async () => {
    await getCouponProbe(items);
  });
  const matched = matchCampaignProducts(source, items, Date.now());
  const active = matched.filter(({ window }) => window === "active");
  const activeIds = new Set(active.flatMap(({ products }) => products.map(({ id }) => id)));
  const selections = [...new Map(matched.filter(({ window }) => window === "selection")
    .flatMap(({ products }) => products).filter(({ id }) => !activeIds.has(id)).map((item) => [item.id, item])).values()];
  const popular = items.filter((item) => item.price && item.currency === "ILS" && item.priceObservedAt)
    .sort((a, b) => (b.orders ?? 0) - (a.orders ?? 0));

  return <PublicShell>
    <main id="main" className="bl-wrap dp-promotions-page">
      <header className="dp-promotions-hero">
        <div>
          <span className="dp-promotion-label"><Tag size={17} aria-hidden="true" /> מחפשים מה בתוקף?</span>
          <h1>מבצעי AliExpress לישראל</h1>
          <p>קמפיינים של AliExpress עם מוצרי מותגים מהקטלוג. בדקו את המחיר, הגרסה ודמי המשלוח לפני ההזמנה.</p>
        </div>
        <Link className="bl-more" href="/deals">לכל מוצרי המותגים <ArrowUpLeft size={17} aria-hidden="true" /></Link>
      </header>
      {active.length ? <div className="dp-promotion-sections">
        {active.map((campaign) => <section key={campaign.name} className="dp-promotion-section" aria-label={campaign.name}>
          <div className="bl-section-head">
            <div><h2 dir="auto">{campaign.name}</h2><p>מוצרים ש־AliExpress כללה בקמפיין.</p></div>
            <span className="dp-promotion-period"><Clock size={16} aria-hidden="true" /> עד {date.format(new Date(campaign.endsAt!))} · שעון ישראל</span>
          </div>
          <PromotionCards products={campaign.products.slice(0, 8)} />
        </section>)}
      </div> : <div className="dp-promotion-status">
        <Clock size={19} aria-hidden="true" />
        <p>{warming || !available ? "נתוני המבצעים מתעדכנים. אפשר להמשיך לקטלוג המוצרים." : "כרגע אין קמפיין עם תוקף מאומת ומוצרי מותגים מהקטלוג."}</p>
      </div>}
      {selections.length > 0 && <section className="dp-promotion-section" aria-labelledby="promotion-selections">
        <div className="bl-section-head"><div><h2 id="promotion-selections">מבחר מוצרים מ־AliExpress</h2><p>מוצרים שנכללו ברשימות הספק. תנאי ההנחה, אם קיימת, מופיעים בקופה.</p></div></div>
        <PromotionCards products={selections.slice(0, 8)} />
      </section>}
      {!active.length && !selections.length && popular.length > 0 && <section className="dp-promotion-section" aria-labelledby="promotion-popular">
        <div className="bl-section-head"><div><h2 id="promotion-popular">מוצרים פופולריים בקטלוג</h2><p>מוצרים מסודרים לפי כמות המכירות שהספק דיווח.</p></div></div>
        <PromotionCards products={popular.slice(0, 8)} />
      </section>}
    </main>
  </PublicShell>;
}
