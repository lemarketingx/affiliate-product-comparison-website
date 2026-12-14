import Link from "next/link";
import { ClipboardList, ScanSearch, PlugZap, House } from "lucide-react";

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
      <h2 id="rd-engines-title">מאיפה רוצים להתחיל?</h2>
      <p className="rd-sub">ארבע דרכים לקבל החלטה בלי לחפש בעשרים לשוניות.</p>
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
