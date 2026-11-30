import Link from "next/link";
import type { PlanOffer } from "./plan-offer-data";

export function PlanProducts({ offers, placement }: { offers: PlanOffer[]; placement: "mission" | "plan" | "chargers" }) {
  return <section className="fp-calc fp-plan-products" aria-label="דגמים לבדיקה">
    <h2>דגמים לבדיקה</h2>
    {offers.length ? <>
      <p>ההצעות מבוססות על סוג המוצר. בדקו בדף הספק את ההתאמה לתשובות שנתתם. בחרו גרסה מתאימה ובדקו מחיר סופי ומשלוח לישראל בקופה.</p>
      <ul>{offers.map((offer) => <li key={offer.id}>
        <Link href={"/products/" + offer.id} dir="auto">{offer.name}</Link>
        {offer.price && <span><bdi>{offer.price}</bdi> לפני משלוח</span>}
        <a className="fp-btn fp-btn-sm" href={"/go/" + offer.id + "?source=catalog&placement=" + placement} target="_blank" rel="sponsored noopener noreferrer">לבדיקת מחיר ומשלוח</a>
      </li>)}</ul>
      <p className="fp-fine">קנייה דרך קישור שותפים עשויה לזכות אותנו בעמלה. <Link href="/disclosure">גילוי נאות</Link></p>
    </> : <p>אין כרגע דגמים מזוהים בפרסום לקטגוריה הזו. אפשר להיעזר ברשימת הבדיקות בהמשך.</p>}
  </section>;
}
