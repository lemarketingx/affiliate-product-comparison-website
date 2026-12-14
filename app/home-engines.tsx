import Link from "next/link";
import { ClipboardList, ScanSearch, PlugZap, House } from "lucide-react";
import { visibleTypes } from "../lib/preflight";
import { getOfferFacets, getOfferPage } from "../lib/providers/server";
import { DASHCAM_GUIDE_PATH } from "../lib/dealpilot/dashcam-guide";
import { OfferCard, OfferListingNote } from "./offer-card";
import { ViewBeacon } from "./view-beacon";

/* Home: the four ways in, then the rules the site keeps. Static copy only: no numbers, prices or claims. */
const ENGINES = [
  { href: "/start", Icon: ClipboardList, title: "תכננו לי קנייה", text: "מתארים פרויקט, ומקבלים רשימת מוצרים שמתאימים לו, עם מחיר ומועד עדכון.", cta: "להתחיל תכנון" },
  { href: "/check", Icon: ScanSearch, title: "בדקו לי מוצר", text: "מדביקים מוצר שמצאתם ורואים מה ידוע עליו, ומה עדיין לא.", cta: "לבדוק מוצר" },
  { href: "/fit", Icon: PlugZap, title: "מצאו מה מתאים לי", text: "בוחרים דגם של שואב רובוטי ורואים אילו חלפים מתאימים לו, ועל מה ההתאמה מבוססת.", cta: "לבדוק התאמה" },
  { href: "/home", Icon: House, title: "הבית שלי", text: "שומרים מה קניתם ומה אתם מתכננים, ורואים הכול במקום אחד.", cta: "לפתוח את הבית" },
] as const;

export function HomeEngines() {
  return (
    <section className="rd-section" aria-labelledby="rd-engines-title">
      <h2 id="rd-engines-title">ארבע פעולות, כל אחת מובילה להחלטה</h2>
      <p className="rd-sub">אפשר לעבור ביניהן בכל שלב. מה שכבר הזנתם עובר איתכם.</p>
      <ul className="rd-engines">
        {ENGINES.map(({ href, Icon, title, text, cta }) => (
          <li key={href}>
            <Link className="rd-engine" href={href}>
              <Icon aria-hidden="true" />
              <strong>{title}</strong>
              <span>{text}</span>
              <em>{cta} ←</em>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HomePrinciples() {
  return (
    <section className="rd-section" aria-labelledby="rd-principles-title">
      <h2 id="rd-principles-title">מה אנחנו מתחייבים להראות</h2>
      <ul className="rd-principles">
        <li><strong>מחיר רק מהספק</strong><span>מחיר מוצג עם המקור, המטבע ומועד העדכון. מחיר ישן לא מוצג כמחיר נוכחי.</span></li>
        <li><strong>התאמה מאומתת עם מקור</strong><span>״מאומת״ אומר שיש מספר חלק מעמוד היצרן. הצהרת מוכר מסומנת בנפרד.</span></li>
        <li><strong>קליקים הם לא רכישות</strong><span>הקישורים הם קישורי שותפים. אנחנו עשויים לקבל עמלה, והמחיר שלכם לא משתנה.</span></li>
      </ul>
      <p className="rd-more"><Link href="/disclosure">איך האתר עובד ומה הגילוי הנאות</Link></p>
    </section>
  );
}

const EXAMPLES = [
  { q: "אני רוצה להתקין מצלמה בחצר בלי חשמל", title: "פרויקט: מצלמה בחצר", text: "רשימת מה צריך, מה כלול בקופסה ומה חסר, עם חיפוש מוצרים לכל שורה." },
  { q: "מסנן ל Roborock S8", title: "התאמה: חלק לשואב", text: "מוצרים לדגם המדויק, עם מקור ההתאמה: מספר חלק מהיצרן או הצהרת מוכר." },
  { q: "האם כדאי לקנות מצלמת דרך", title: "כדאיות: לפני שקונים", text: "עלות כוללת לישראל והיסטוריית מחיר, אם נשמרה." },
] as const;

export function HomeExamples() {
  return (
    <section className="rd-section" aria-labelledby="rd-examples-title">
      <h2 id="rd-examples-title">דוגמאות למה שאפשר לעשות כאן</h2>
      <ul className="rd-engines">
        {EXAMPLES.map((e) => (
          <li key={e.q}><Link className="rd-engine" href={"/start?q=" + encodeURIComponent(e.q)}>
            <strong>{e.title}</strong><span>{e.text}</span><em>״{e.q}״ ←</em>
          </Link></li>
        ))}
        <li><Link className="rd-engine" href={DASHCAM_GUIDE_PATH} prefetch={false}>
          <strong>מדריך: מצלמות דרך 70mai</strong><span>השוואה בין הדגמים ומה חשוב לבדוק לפני הרכישה.</span><em>למדריך ←</em>
        </Link></li>
      </ul>
    </section>
  );
}

export function HomeProjects() {
  const types = visibleTypes().filter((t) => t.status === "approved").slice(0, 6);
  if (!types.length) return null;
  return (
    <section className="rd-section" aria-labelledby="rd-projects-title">
      <h2 id="rd-projects-title">פרויקטים שאפשר להתחיל מהם</h2>
      <p className="rd-sub">תבניות תכנון מאושרות. כל אחת מראה מה כלול, מה חסר ומה כדאי לבדוק.</p>
      <ul className="rd-engines">
        {types.map((t) => (
          <li key={t.id}><Link className="rd-engine" href={"/project/" + t.id}>
            <strong>{t.name}</strong><span>{t.need}</span><em>לתכנון ←</em>
          </Link></li>
        ))}
      </ul>
      <p className="rd-more"><Link href="/start">לכל התבניות והחיפוש החופשי</Link></p>
    </section>
  );
}

export async function HomeOffers() {
  const [page, facets] = await Promise.all([getOfferPage({}, 4), getOfferFacets({})]);
  if (!page.items.length) return null;
  return (
    <section className="rd-section" aria-labelledby="rd-offers-title">
      <h2 id="rd-offers-title">מוצרים בקטלוג הישראלי</h2>
      <OfferListingNote updatedMin={facets.price_updated_min} updatedMax={facets.price_updated_max} />
      <div className="bl-grid tc-offer-grid">{page.items.map((o) => <OfferCard key={o.external_id} offer={o} placement="home" />)}</div>
      <ViewBeacon page="/go/ksp/home" />
      <p className="rd-more"><Link href="/deals?market=il">לכל המוצרים בישראל</Link></p>
    </section>
  );
}
