"use client";

import { useState } from "react";
import { formatShekels } from "../../lib/dealpilot/urls";
import { shoppingAmount, shoppingDifference } from "../../lib/dealpilot/purchase-check";
import "./purchase-check.css";

export function PriceComparison({ total, shop }: { total: number | null; shop: "KSP" | "AliExpress" }) {
  const [otherText, setOther] = useState("");
  const other = shoppingAmount(otherText);
  const diff = total !== null && other !== null ? shoppingDifference(total, other) : null;
  return <div className="t-check-compare">
    <label>מחיר סופי לאותו דגם בחנות אחרת (₪)
      <input type="text" inputMode="decimal" maxLength={12} placeholder="למשל 249.90"
        value={otherText} onChange={(event) => setOther(event.target.value)} />
    </label>
    <p className="t-check-note">השוו את אותו דגם ואותה גרסה, כולל משלוח ותשלומים ככל שיש.</p>
    <p className="t-check-answer" role="status">
      {otherText.trim() && other === null ? "הזינו מחיר תקין בשקלים."
        : diff === null ? "לאחר הזנת שני הסכומים נראה איפה המחיר נמוך יותר."
        : diff === 0 ? "לפי הסכומים שהוזנו, המחירים זהים."
        : <>{diff < 0 ? <><bdi>{shop}</bdi> זולה יותר</> : "החנות האחרת זולה יותר"} ב־<bdi>{formatShekels(Math.abs(diff))}</bdi> לפי הסכומים שהוזנו.</>}
    </p>
  </div>;
}

export function LocalPurchaseCost({ listedPrice }: { listedPrice: number }) {
  const [shippingText, setShipping] = useState("");
  const delivery = shoppingAmount(shippingText, true);
  const total = delivery === null ? null : listedPrice + delivery;
  return <section className="t-purchase-check" aria-labelledby="local-total-heading">
    <span className="t-check-kicker">כלי תכל׳ס</span>
    <h2 id="local-total-heading">האם ההצעה משתלמת לכם?</h2>
    <p>הוסיפו את המשלוח למחיר שדווח ובדקו מול הצעה אחרת לאותו דגם.</p>
    <label>עלות משלוח או איסוף (₪)
      <input type="text" inputMode="decimal" maxLength={12} placeholder="0 אם חינם"
        value={shippingText} onChange={(event) => setShipping(event.target.value)} />
    </label>
    <p className="t-check-total" role="status">{total === null
      ? "הזינו משלוח או 0 לאיסוף חינם כדי לחשב סך משוער."
      : <>סך משוער ב־KSP: <strong dir="ltr">{formatShekels(total)}</strong></>}</p>
    <PriceComparison total={total} shop="KSP" />
    <p className="t-check-note">החישוב משתמש במחיר שנשמר בתכל׳ס. המחיר והתנאים בקופה הם הקובעים.</p>
  </section>;
}
