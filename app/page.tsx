import { siteOrigin } from "../lib/site-url";
import { PublicShell } from "./public-shell";
import { HomeHero } from "./home-hero";
import { HomeModelSearch } from "./fit/home-model-search";
import { fitSearchOptions } from "../lib/fit/model-search";
import "./fit/home-search.css";
import { HomeModelBrowser } from "./fit/home-model-browser";
import { HomeEngines, HomeExamples, HomeOffers, HomePrinciples, HomeProjects } from "./home-engines";

export const revalidate = 60;
export const metadata = { alternates: { canonical: "/" } };
export default function HomePage() {
  const origin = siteOrigin();
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": origin + "/#website",
    name: "מה שווה",
    url: origin + "/",
    inLanguage: "he-IL",
    description: "מוצרים מחנויות בישראל ומחו״ל, עם מחיר ומועד עדכון, לקונים בישראל.",
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <PublicShell homeSearch>
      <main id="main" className="fit-browse-home">
        <HomeHero />
        <HomeEngines />
        <HomeExamples />
        <HomeProjects />
        <section className="rd-section rd-catalog-search" aria-labelledby="rd-catalog-title">
          <h2 id="rd-catalog-title">מחפשים מוצר או דגם מסוים?</h2>
          <p className="rd-sub">חיפוש לפי שם, מותג או דגם, עם תוצאות מהקטלוג בישראל ומחו״ל.</p>
          <HomeModelSearch models={fitSearchOptions} />
        </section>
        <HomeModelBrowser />
        <HomeOffers />
        <HomePrinciples />
      </main>
    </PublicShell>
  </>;
}
