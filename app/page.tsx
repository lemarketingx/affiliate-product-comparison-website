import { siteOrigin } from "../lib/site-url";
import DealPilotHome from "./dealpilot-home";
import { getCatalog } from "../lib/aliexpress/catalog";
import { getPublicPromotions } from "../lib/aliexpress/banners";
import { getUsdRate } from "../lib/dealpilot/fx";

export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/" } };
export default function HomePage() {
  const origin = siteOrigin();
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": origin + "/#website",
    name: "תכל׳ס",
    url: origin + "/",
    inLanguage: "he-IL",
    description: "מוצרים מחנויות בישראל ומחו״ל, עם מחיר ומועד עדכון, לקונים בישראל.",
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <DealPilotHome catalog={getCatalog()} usdRate={getUsdRate()} promotions={getPublicPromotions()} />
  </>;
}
