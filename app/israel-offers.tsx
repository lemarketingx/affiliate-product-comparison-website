import Link from "next/link";
import { getOfferPage } from "../lib/providers/server";
import type { OfferQuery } from "../lib/providers/catalog-query";
import { OfferCard } from "./offer-card";
import { ViewBeacon } from "./view-beacon";

/** A shelf of Israeli (KSP) offers from the paged catalog. Renders nothing when there are none (no empty shelf). */
export async function IsraelOffers({ limit = 8, placement = "home", title = "נבחרים בישראל", sub = "מוצרים מ־KSP במחיר שמופיע אצל KSP.", query = {}, more = "/deals?market=il", moreLabel = "לכל המוצרים בישראל" }: {
  limit?: number; placement?: "home" | "israel" | "deals" | "brand"; title?: string; sub?: string; query?: Partial<OfferQuery>; more?: string | null; moreLabel?: string;
}) {
  const page = await getOfferPage(query, limit);
  if (!page.items.length) return null;
  return (
    <section className="bl-wrap bl-featured dp-israel-offers" aria-labelledby={"dp-il-" + placement}>
      <div className="bl-section-head">
        <div>
          <h2 id={"dp-il-" + placement}>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {more && <Link href={more} className="bl-more">{moreLabel}{page.total > limit ? ` (${page.total.toLocaleString("he-IL")})` : ""}</Link>}
      </div>
      <div className="bl-grid tc-offer-grid">{page.items.map((o) => <OfferCard key={o.provider + ":" + o.external_id} offer={o} placement={placement} />)}</div>
      <ViewBeacon page={"/go/ksp/" + placement} />
    </section>
  );
}
