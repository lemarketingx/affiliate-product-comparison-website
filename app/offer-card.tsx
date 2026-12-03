import "./offers.css";
import { type Offer, offerPriceView, PROVIDERS } from "../lib/providers/offers";
import { MarketTag } from "./market-tag";

const ils = (n: number) => "₪" + n.toLocaleString("he-IL", { maximumFractionDigits: 2 });
const when = (iso: string) => new Date(iso).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

/* A curated offer from an Israeli retailer. The provider's stored price is always shown with the time it
   was last updated (owner decision 2026-12-03); the final price is at the retailer's checkout. No stock,
   shipping or warranty claims, and the affiliate commission is never shown to shoppers. */
export function OfferCard({ offer, placement }: { offer: Offer; placement: "home" | "israel" | "deals" | "fit" }) {
  const provider = PROVIDERS[offer.provider];
  const view = offerPriceView(offer);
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
          <span className="dp-offer-brand" dir="ltr">{offer.brand ?? ""}</span>
          {offer.category && <span className="bl-card-cat">{offer.category}</span>}
        </div>
        <MarketTag market={provider.market} provider={provider.name} />
        <h3 dir="auto">{offer.name}</h3>
        {offer.model && <p className="bl-card-orders" dir="auto">דגם: {offer.model}</p>}
        <div className="dp-product-price">
          <span>מחיר ב־{provider.name}</span>
          {view.price !== null ? (
            <strong dir="ltr">{ils(view.price)}</strong>
          ) : (
            <strong className="is-none">בדקו מחיר עדכני באתר</strong>
          )}
        </div>
        {view.listPrice !== null && view.discountPercent !== null && (
          <p className="dp-offer-was">במקום <s dir="ltr">{ils(view.listPrice)}</s> · {view.discountPercent}% הנחה לפי {provider.name}</p>
        )}
        <small className={"bl-card-fresh" + (view.price === null ? " is-unknown" : "") + (view.mayHaveChanged ? " is-old" : "")}>
          {view.price === null
            ? `אין מחיר שמור · המחיר באתר ${provider.name}`
            : `${view.checkedAt ? `מחיר מעודכן ל־${when(view.checkedAt)}` : "מועד העדכון לא ידוע"}${view.mayHaveChanged ? " · ייתכן שהשתנה" : ""} · המחיר הסופי בקופה ב־${provider.name}`}
        </small>
        <div className="bl-card-foot">
          <a className="bl-card-action" href={href} rel="sponsored nofollow noopener" target="_blank">לרכישה ב־{provider.name} ←</a>
        </div>
        <p className="dp-offer-disclosure">קישור שותפים: ייתכן שנקבל עמלה, בלי עלות נוספת לכם.</p>
      </div>
    </article>
  );
}
