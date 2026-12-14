import { siteOrigin } from "../lib/site-url";
import { PublicShell } from "./public-shell";
import { HomeSearchHero } from "./fit/home-search-hero";
import { HomeModelBrowser } from "./fit/home-model-browser";
import { HomeEngines, HomePrinciples } from "./home-engines";

export const revalidate = 60;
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
    <PublicShell homeSearch>
      <main id="main" className="fit-browse-home">
        <HomeSearchHero />
        <HomeModelBrowser />
        <HomeEngines />
        <HomePrinciples />
      </main>
    </PublicShell>
  </>;
}
