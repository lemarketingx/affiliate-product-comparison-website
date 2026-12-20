import Link from "next/link";
import { ArrowUpLeft, Camera } from "lucide-react";
import { getCatalog } from "../../../lib/aliexpress/catalog";
import { DASHCAM_GUIDE_PATH, DASHCAM_MODELS, DASHCAM_PLACEMENT } from "../../../lib/dealpilot/dashcam-guide";
import { identifyListedBrand } from "../../../lib/dealpilot/brands";
import { formatMoney } from "../../../lib/dealpilot/urls";
import { priceAgeHours, PRICE_WARN_AGE_HOURS } from "../../../lib/catalog-store/price-view";
import { PublicShell } from "../../public-shell";
import ProductImage from "../../product-image";
import "./guide.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "מצלמות דרך 70mai: השוואת M310 Plus, A410 Neo ו־A810S | מה שווה",
  description: "שלוש מצלמות דרך של 70mai לפי הצורך: קדמית 2K, תמיכה בצילום אחורי או 4K. מה כלול, מה לבדוק ומחירי AliExpress מהקטלוג.",
  alternates: { canonical: DASHCAM_GUIDE_PATH },
};
const date = new Intl.DateTimeFormat("he-IL", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" });

export default async function DashcamGuide() {
  const catalog = await getCatalog();
  const listings = new Map(catalog.items.filter((item) => identifyListedBrand(item)?.slug === "70mai").map((item) => [item.id, item]));
  return <PublicShell>
    <main id="main" className="t-dashcam-guide">
      <nav aria-label="מיקום" className="t-dashcam-breadcrumb"><Link href="/">בית</Link><span aria-hidden="true">/</span><Link href="/brands/70mai">כל מוצרי 70mai</Link></nav>
      <header className="t-dashcam-head">
        <span><Camera size={17} aria-hidden="true" /> מדריך קנייה</span>
        <h1>איזו מצלמת דרך של <bdi>70mai</bdi> מתאימה לכם?</h1>
        <p>שלוש אפשרויות, משלוש סיבות שונות: צילום קדמי במחיר נמוך יחסית, תיעוד גם מאחור או צילום קדמי ב־4K.</p>
      </header>
      <section className="t-dashcam-models" aria-label="השוואת שלושה דגמים">
        {DASHCAM_MODELS.map((model) => {
          const item = listings.get(model.id);
          const price = item?.price && item.currency === "ILS" ? formatMoney(item.price, item.currency) : null;
          const observedAt = item?.priceObservedAt && Number.isFinite(Date.parse(item.priceObservedAt)) ? item.priceObservedAt : null;
          const older = (priceAgeHours(observedAt) ?? 0) > PRICE_WARN_AGE_HOURS;
          return <article className="t-dashcam-card" key={model.id}>
            <div className="t-dashcam-photo">
              <ProductImage src={item?.image ?? null} alt="" width={300} height={180} label={"70mai " + model.name} />
            </div>
            <div className="t-dashcam-body">
              <span className="t-dashcam-role">{model.role}</span>
              <h2><bdi>70mai {model.name}</bdi></h2>
              <p>{model.benefit}</p>
              <ul><li><bdi>{model.resolution}</bdi> מקדימה</li><li>{model.option}</li></ul>
              <p className="t-dashcam-check"><strong>לפני שקונים:</strong> {model.check}</p>
              <a className="t-dashcam-source" href={model.source} target="_blank" rel="noopener noreferrer">מפרט היצרן <ArrowUpLeft size={13} aria-hidden="true" /></a>
              <div className="t-dashcam-offer">
                {price ? <><strong dir="ltr">{price}</strong><small>מחיר מדווח לפני משלוח ומסים{observedAt && <> · <time dateTime={observedAt}>{date.format(Date.parse(observedAt))}</time></>}{older && " · ייתכן שהשתנה"}</small></> :
                  <small>{item ? "אין מחיר עדכני בקטלוג" : "אין כרגע הצעה לדגם הזה בקטלוג"}</small>}
                {item && <Link className="t-dashcam-cta" href={"/products/" + model.id + "?via=" + DASHCAM_PLACEMENT} prefetch={false}
                  aria-label={"לפרטי 70mai " + model.name}>לפרטי המוצר <ArrowUpLeft size={16} aria-hidden="true" /></Link>}
              </div>
            </div>
          </article>;
        })}
      </section>
      <section className="t-dashcam-note" aria-labelledby="dashcam-before">
        <h2 id="dashcam-before">לפני שמזמינים</h2>
        <p>השוו את אותה חבילה: מצלמה אחורית, כרטיס זיכרון וערכת חניה לא בהכרח כלולים. מחיר המוצר מתייחס לגרסה שהמוכר דיווח עליה; מחיר סופי, משלוח ומלאי בודקים בקופה.</p>
        <p>רכישה דרך קישורי שותפים עשויה לזכות אותנו בעמלה. <Link href="/disclosure">גילוי נאות</Link> · <Link href="/brands/70mai">לכל מוצרי 70mai</Link></p>
      </section>
    </main>
  </PublicShell>;
}
