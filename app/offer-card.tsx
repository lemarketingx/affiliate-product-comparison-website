import "./offers.css";
import { type Offer, offerPriceView, PROVIDERS } from "../lib/providers/offers";
import { MarketTag } from "./market-tag";

const ils = (n: number) => "₪" + n.toLocaleString("he-IL", { maximumFractionDigits: 2 });

/* A product from an Israeli retailer (KSP). A clean commercial card: image, brand, provider, name,
   the provider's price (with its own previous price and discount only when the provider gave one) and
   one purchase action. Price source, update time and the affiliate disclosure are shown once per
   listing (OfferListingNote), not repeated on every card. No stock, rating, shipping or warranty
   claims, and never the commission. A card without a price is not rendered. */
export function OfferCard({ offer, placement, eager = false }: { offer: Offer; placement: "home" | "israel" | "deals" | "fit" | "search" | "brand"; eager?: boolean }) {
  const provider = PROVIDERS[offer.provider];
  const view = offerPriceView(offer);
  if (view.price === null) return null;
  const href = `/go/ksp/${offer.external_id}?placement=${placement}`;
  const discount = view.discountPercent;
  return (
    <article className="dp-product bl-card dp-offer-card">
      <div className="bl-card-media" aria-hidden="true">
        {offer.image_url
          ? // eslint-disable-next-line @next/next/no-img-element
            <img src={offer.image_url} alt="" loading={eager ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" width={400} height={400} />
          : <span className="dp-offer-noimg">{offer.brand ?? provider.name}</span>}
        {discount !== null && <span className="tc-off" dir="ltr">−{discount}%</span>}
      </div>
      <div className="bl-card-body">
        <div className="bl-card-top">
          {offer.brand ? <span className="dp-offer-brand" dir="ltr">{offer.brand}</span> : <span />}
          <MarketTag market={provider.market} provider={provider.name} />
        </div>
        <h3 dir="auto">
          <a href={href} rel="sponsored nofollow noopener" target="_blank" aria-label={`${offer.name}, ${ils(view.price)} ב־${provider.name} (נפתח בחלון חדש)`}>{offer.name}</a>
        </h3>
        <div className="tc-offer-price">
          <strong dir="ltr">{ils(view.price)}</strong>
          {view.listPrice !== null && <s dir="ltr" aria-label={"במקום " + ils(view.listPrice)}>{ils(view.listPrice)}</s>}
        </div>
        <div className="bl-card-foot">
          <a className="tc-buy is-il" href={href} rel="sponsored nofollow noopener" target="_blank" tabIndex={-1} aria-hidden="true">לרכישה ב־{provider.name}</a>
        </div>
      </div>
    </article>
  );
}

/* One line per listing: where prices come from, when they were updated, and that links are affiliate
   links. Replaces the per-card notes. */
export function OfferListingNote({ updatedMin, updatedMax }: { updatedMin: string | null; updatedMax: string | null }) {
  const d = (iso: string) => new Date(iso).toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem", day: "numeric", month: "numeric", year: "numeric" });
  const when = updatedMax ? (updatedMin && d(updatedMin) !== d(updatedMax) ? `${d(updatedMin)}–${d(updatedMax)}` : d(updatedMax)) : null;
  return (
    <p className="tc-listing-note">
      מחירי KSP מממשק השותפים של KSP{when ? `, עודכנו ${when}` : ""}. המחיר הקובע הוא באתר KSP.{" "}
      קישורי רכישה הם קישורי שותפים. <a href="/disclosure">גילוי נאות</a>
    </p>
  );
}
