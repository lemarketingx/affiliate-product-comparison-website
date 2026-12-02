import Link from "next/link";
import { getPublicOfferPage } from "../lib/providers/server";
import type { Offer } from "../lib/providers/offers";
import { OfferCard } from "./offer-card";

/** "קונים בישראל": published KSP offers. Renders nothing when there are none (no empty shelf). */
export async function IsraelOffers({ limit = 8, placement = "home", heading = true, items }: { limit?: number; placement?: "home" | "israel" | "deals"; heading?: boolean; items?: Offer[] }) {
  const offers = items ?? (await getPublicOfferPage({ limit })).items;
  if (!offers.length) return null;
  return (
    <section className="bl-wrap bl-featured dp-israel-offers" aria-labelledby={heading ? "dp-israel-title" : undefined} aria-label={heading ? undefined : "קנייה בישראל"}>
      {heading && (
        <div className="bl-section-head">
          <div>
            <p className="sr-eyebrow">קונים בישראל</p>
            <h2 id="dp-israel-title">מוצרים מחנויות בישראל</h2>
            <p>מוצרים מ־KSP. מחירים מאומתים או מחירים עדכניים שנצפו בממשק השותפים ומסומנים בהתאם. אחריות, מלאי ומשלוח נבדקים אצל החנות.</p>
          </div>
          {placement === "home" && <Link href="/deals?market=il" className="bl-more">לכל המוצרים בישראל</Link>}
        </div>
      )}
      <div className="bl-grid">{offers.slice(0, limit).map((o) => <OfferCard key={o.provider + ":" + o.external_id} offer={o} placement={placement} />)}</div>
    </section>
  );
}
