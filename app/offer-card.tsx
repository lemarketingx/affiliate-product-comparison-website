import "./offers.css";
import { type Offer, offerPriceView, observedOfferPrice, PROVIDERS } from "../lib/providers/offers";

const ils = (n: number) => "₪" + n.toLocaleString("he-IL", { maximumFractionDigits: 2 });
const when = (iso: string) => new Date(iso).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

/* A curated offer from an Israeli retailer. Price only when verified recently; a previous price and
   discount only from the same verified observation. No stock, shipping or warranty claims, and the
   affiliate commission is never shown to shoppers. */
export function OfferCard({ offer, placement }: { offer: Offer; placement: "home" | "israel" | "deals" | "fit" }) {
  const provider = PROVIDERS[offer.provider];
  const view = offerPriceView(offer);
  const observed = view.price === null ? observedOfferPrice(offer) : null;
  const shownPrice = view.price ?? observed;
  if (shownPrice === null) return null;
  const href = `/go/ksp/${offer.external_id}?placement=${placement}`;
  return (
    <article className="dp-product bl-card dp-offer-card">
      <div className="bl-card-media" aria-hidden="true">
        {offer.image_url
          ? // eslint-disable-next-line @next/next/no-img-element
            <img src={offer.image_url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
          : <span className="dp-offer-noimg">{offer.brand ?? provider.name}</span>}
      </div>
      <div className="bl-card-body">
        <div className="bl-card-top">
          <span className="dp-offer-provider">{provider.name} · {provider.label}</span>
          {offer.category && <span className="bl-card-cat">{offer.category}</span>}
        </div>
        <h3 dir="auto">{offer.name}</h3>
        {offer.model && <p className="bl-card-orders" dir="auto">דגם: {offer.model}</p>}
        <div className="dp-product-price">
          <span>מחיר ב־{provider.name}</span>
          {shownPrice !== null ? (
            <strong dir="ltr">{ils(shownPrice)}</strong>
          ) : (
            <strong className="is-none">בדקו מחיר עדכני באתר</strong>
          )}
        </div>
        {view.listPrice !== null && view.discountPercent !== null && (
          <p className="dp-offer-was">במקום <s dir="ltr">{ils(view.listPrice)}</s> · {view.discountPercent}% הנחה לפי {provider.name}</p>
        )}
        <small className={"bl-card-fresh" + (observed !== null ? " is-old" : "") + (view.mayHaveChanged ? " is-old" : "")}>
          {view.price !== null && view.checkedAt
            ? `המחיר נבדק ${when(view.checkedAt)}${view.mayHaveChanged ? " · ייתכן שהשתנה" : ""} · סופי בקופה`
            : `מחיר מממשק השותפים של KSP, נצפה ${when(offer.observed_at!)} · לא אומת בדף המוצר · ייתכן שהשתנה`}
        </small>
        <div className="bl-card-foot">
          <a className="bl-card-action" href={href} rel="sponsored nofollow noopener" target="_blank">לרכישה ב־{provider.name} ←</a>
        </div>
        <p className="dp-offer-disclosure">קישור שותפים: ייתכן שנקבל עמלה, בלי עלות נוספת לכם.</p>
      </div>
    </article>
  );
}
