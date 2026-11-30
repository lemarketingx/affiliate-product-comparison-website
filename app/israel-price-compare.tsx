import { israelPricesForProduct } from "../lib/preflight/israel-prices";
import { formatShekels } from "../lib/dealpilot/urls";

/** Same-model Israeli prices entered by the owner, each with its store, link and
 *  check date. Two facts side by side; no savings figure is computed, because the
 *  AliExpress price excludes shipping and may be a different variant price. */
export function IsraelPriceCompare({ productId }: { productId: string }) {
  const prices = israelPricesForProduct(productId);
  if (!prices.length) return null;
  const date = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("he-IL");
  return (
    <section className="sr-israel-compare" aria-label="מחיר אותו דגם בישראל">
      <strong>אותו דגם בחנות בישראל</strong>
      <ul>
        {prices.map((p) => (
          <li key={p.store + p.url}>
            <span dir="ltr">{formatShekels(p.priceILS)}</span> ב־
            <a href={p.url} target="_blank" rel="noopener noreferrer nofollow">{p.store}</a>
            <small> · נבדק ידנית ב־{date(p.checkedAt)}, ייתכן שהשתנה</small>
          </li>
        ))}
      </ul>
      <small>המחיר ב־AliExpress מוצג לפני משלוח, וייתכן שהוא של גרסה אחרת. השוו את אותה גרסה בקופה.</small>
    </section>
  );
}
