import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpLeft, Clock } from "lucide-react";
import { getPublicPromotions } from "../../lib/aliexpress/banners";
import { getCatalog } from "../../lib/aliexpress/catalog";
import { catalogPromotionCard, promotionView } from "../../lib/aliexpress/promotion-view";
import { campaignPeriod, campaignZoneLabels, currentCampaignAnnouncement } from "../../lib/aliexpress/campaign-announcement";
import { getStoredCampaignAnnouncement } from "../../lib/aliexpress/campaign-announcement-server";
import { OfficialPromotionBanner, PromotionCards, promotionEndDate } from "../promotion-products";
import { PublicShell } from "../public-shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "מבצעי AliExpress לישראל | DealPilot",
  description: "קמפיינים ומבחר מוצרים של AliExpress לקונים בישראל. בדקו אילו מבצעים בתוקף, מה המחיר המדווח ובאיזה מטבע.",
  alternates: { canonical: "/promotions" },
};

export default async function PromotionsPage() {
  const [{ items, available, warming }, source, storedCampaign] = await Promise.all([getCatalog(), getPublicPromotions(), getStoredCampaignAnnouncement()]);
  const { active, selections } = promotionView(source, items);
  const announcement = storedCampaign ?? currentCampaignAnnouncement();
  const popular = [...items].sort((a, b) => (b.orders ?? 0) - (a.orders ?? 0))
    .flatMap((item) => catalogPromotionCard(item) ?? []).slice(0, 8);
  const hasLiveCampaigns = active.length > 0 || source.officialBanners.length > 0;

  return <PublicShell>
    <main id="main" className="bl-wrap dp-promotions-page">
      <header className="dp-promotions-hero">
        <div>
          <h1>מבצעי AliExpress לישראל</h1>
          <p>קמפיינים ומוצרים שריכזנו מרשימות AliExpress לישראל. המחיר והמשלוח הסופיים נקבעים בקופה. רכישה דרך חלק מהקישורים עשויה לזכות אותנו בעמלה.</p>
        </div>
        <Link className="bl-more" href="/deals">לכל מוצרי המותגים <ArrowUpLeft size={17} aria-hidden="true" /></Link>
      </header>
      {announcement && <section className="dp-promotion-announcement" aria-labelledby="promotion-announcement-title">
        <div>
          <h2 id="promotion-announcement-title">{announcement.title} ב־AliExpress</h2>
          <p>AliExpress קובעת אילו מוצרים משתתפים בקמפיין ואת תנאי ההנחה בקופה.</p>
        </div>
        <span className="dp-promotion-period"><Clock size={16} aria-hidden="true" /> <bdi dir="ltr">{campaignPeriod(announcement)}</bdi> · {campaignZoneLabels[announcement.timeZone]}</span>
      </section>}
      {source.officialBanners.length > 0 && <div className="dp-official-promotions">{source.officialBanners.map((banner) =>
        <OfficialPromotionBanner key={banner.id} banner={banner} />)}</div>}
      {active.length > 0 && <div className="dp-promotion-sections">
        {active.map((campaign) => <section key={campaign.name} className="dp-promotion-section" aria-label={campaign.name}>
          <div className="bl-section-head">
            <div><h2 dir="auto">{campaign.name}</h2><p>מוצרים ש־AliExpress כללה בקמפיין.</p></div>
            <span className="dp-promotion-period"><Clock size={16} aria-hidden="true" /> עד {promotionEndDate.format(new Date(campaign.endsAt!))} · שעון ישראל</span>
          </div>
          <PromotionCards products={campaign.products.slice(0, 8)} />
        </section>)}
      </div>}
      {!announcement && !hasLiveCampaigns && <div className="dp-promotion-status">
        <Clock size={19} aria-hidden="true" />
        <p>{source.checkedAt || (available && !warming) ? "כרגע אין קמפיין עם תאריכי תוקף שאפשר לאמת." : "נתוני המבצעים מתעדכנים. אפשר להמשיך לקטלוג המוצרים."}</p>
      </div>}
      {selections.length > 0 && <section className="dp-promotion-section" aria-labelledby="promotion-selections">
        <div className="bl-section-head"><div><h2 id="promotion-selections">מבחר מוצרים מ־AliExpress</h2><p>מוצרים שנכללו ברשימות הספק. תנאי ההנחה, אם קיימת, מופיעים בקופה.</p></div></div>
        <PromotionCards products={selections} />
      </section>}
      {!hasLiveCampaigns && !selections.length && popular.length > 0 && <section className="dp-promotion-section" aria-labelledby="promotion-popular">
        <div className="bl-section-head"><div><h2 id="promotion-popular">מוצרים פופולריים בקטלוג</h2><p>מוצרים מסודרים לפי כמות המכירות שהספק דיווח.</p></div></div>
        <PromotionCards products={popular} />
      </section>}
    </main>
  </PublicShell>;
}
