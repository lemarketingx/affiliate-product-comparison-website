import Link from "next/link";
import { getPublicOffers } from "../lib/providers/server";
import { OfferCard } from "./offer-card";

/** "קונים בישראל": published KSP offers. Renders nothing when there are none (no empty shelf). */
export async function IsraelOffers({ limit = 8, placement = "home", heading = true }: { limit?: number; placement?: "home" | "israel" | "deals"; heading?: boolean }) {
  const offers = await getPublicOffers();
  if (!offers.length) return null;
  return (
    <section className="bl-wrap bl-featured dp-israel-offers" aria-labelledby={heading ? "dp-israel-title" : undefined} aria-label={heading ? undefined : "קנייה בישראל"}>
      {heading && (
        <div className="bl-section-head">
          <div>
            <p className="sr-eyebrow">קונים בישראל</p>
            <h2 id="dp-israel-title">מבצעים מחנויות בישראל</h2>
            <p>מוצרים מ־KSP עם מחיר שבדקנו ומועד הבדיקה. אחריות, מלאי ומשלוח נבדקים אצל החנות.</p>
          </div>
          {placement === "home" && <Link href="/deals?market=il" className="bl-more">לכל המבצעים בישראל</Link>}
        </div>
      )}
      <div className="bl-grid">{offers.slice(0, limit).map((o) => <OfferCard key={o.provider + ":" + o.external_id} offer={o} placement={placement} />)}</div>
    </section>
  );
}
