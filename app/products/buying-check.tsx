import { listingProductType } from "../../lib/dealpilot/product-titles";
import { purchaseChecks } from "../../lib/dealpilot/purchase-check";
import "./purchase-check.css";

export function BuyingCheck({ title, market }: { title: string; market: "local" | "import" }) {
  const checks = purchaseChecks(title, listingProductType(title), market);
  return <section className="t-purchase-check t-check-steps bl-section" aria-labelledby="tachles-buying-check">
    <span className="t-check-kicker">בדיקת קנייה ב־30 שניות</span>
    <h2 id="tachles-buying-check">שלושה דברים לבדוק לפני שקונים</h2>
    <ol>
      {checks.map(([label, detail]) => <li key={label}><strong>{label}</strong><span>{detail}</span></li>)}
    </ol>
  </section>;
}
