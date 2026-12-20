import Link from "next/link";
import { Search } from "lucide-react";
import { Brand } from "./public-shell";
import { START_EXAMPLES } from "../lib/tachles/labels";

/* Home, step 1 and 2: one clear message and a natural-language search. The search goes to /start, where the
   deterministic router picks the engine (plan, check, fit, home) or falls back to the catalog. */
export function HomeHero() {
  return (
    <section className="rd-hero" aria-labelledby="rd-hero-title">
      <Brand />
      <h1 id="rd-hero-title">מה לקנות, מה מתאים, ואם זה שווה את זה.</h1>
      <p className="rd-hero-lead">ספרו במילים שלכם מה אתם רוצים להשיג. תכל׳ס מתכנן את הקנייה, בודק התאמה וכדאיות, ושומר את מה שכבר יש לכם.</p>
      <form className="rd-ask" action="/start" method="get" role="search" aria-label="חיפוש בשפה טבעית">
        <label className="rd-sr" htmlFor="rd-ask-q">מה אתם רוצים לעשות?</label>
        <input id="rd-ask-q" name="q" maxLength={200} autoComplete="off" placeholder="למשל: אני רוצה להתקין מצלמה בחצר בלי חשמל" />
        <button type="submit"><Search size={18} aria-hidden="true" /> תכל׳ס, מה צריך?</button>
      </form>
      <ul className="rd-chips" aria-label="דוגמאות לשאלות">
        {START_EXAMPLES.slice(0, 4).map((e) => <li key={e}><Link href={"/start?q=" + encodeURIComponent(e)}>{e}</Link></li>)}
      </ul>
      <p className="rd-hero-alt">מחפשים לפי שם מוצר או מותג? <Link href="/search">חיפוש בקטלוג</Link></p>
    </section>
  );
}
