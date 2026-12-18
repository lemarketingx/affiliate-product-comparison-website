import { HandoffBar } from "../handoff-bar";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpLeft, Search } from "lucide-react";
import { PublicShell } from "../public-shell";
import { ENGINE_READY, routeIntent } from "../../lib/tachles/intent";
import { ENGINE_INFO, INTENT_LABEL, START_EXAMPLES } from "../../lib/tachles/labels";
import { TrackBeacon } from "../track-beacon";
import "./start.css";

export const dynamic = "force-dynamic";
// A working prototype on a feature branch: not for search engines until the owner adopts it as the entry.
export const metadata: Metadata = {
  title: "מה אתם רוצים לעשות היום? | תכל׳ס",
  description: "ספרו מה אתם צריכים. תכל׳ס יעזור להבין מה לקנות, מה מתאים ומה מיותר.",
  alternates: { canonical: "/start" },
  robots: { index: false, follow: true },
};

type SP = Record<string, string | string[] | undefined>;
const engines = ["project", "fit", "check", "home"] as const;

export default async function Start({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 200) : "";
  const result = q ? routeIntent(q) : null;
  const understood = result && result.intent !== "unknown";
  return (
    <PublicShell>
      <main id="main" className="st-wrap">
        <HandoffBar sp={sp} />
        <section className="st-hero" aria-labelledby="st-h1">
          <h1 id="st-h1">מה אתם רוצים לעשות היום?</h1>
          <p className="st-lead">ספרו לנו מה אתם צריכים. תכל׳ס יעזור לכם להבין מה לקנות, מה מתאים לכם ומה מיותר.</p>
          <form className="st-form" action="/start" method="get" role="search">
            <label className="st-sr" htmlFor="st-q">תארו מה אתם רוצים להשיג</label>
            <input id="st-q" name="q" defaultValue={q} maxLength={200} autoComplete="off" placeholder="למשל: אני רוצה להתקין מצלמה בחצר בלי חשמל" />
            <button type="submit"><Search size={18} aria-hidden="true" /> תכל׳ס, מה צריך?</button>
          </form>
          <ul className="st-examples" aria-label="דוגמאות">
            {START_EXAMPLES.map((e) => (
              <li key={e}><Link href={"/start?q=" + encodeURIComponent(e)}>{e}</Link></li>
            ))}
          </ul>
        </section>

        {result && <TrackBeacon engine="entry" event={understood ? "search" : "no_results"} />}
        {result && (
          <section className="st-result" aria-live="polite" aria-labelledby="st-r">
            <p className="st-kicker">מה הבנו</p>
            <h2 id="st-r">{INTENT_LABEL[result.intent]}</h2>
            {understood ? (
              <>
                <ul className="st-why">
                  {result.reasons.map((r) => <li key={r}>{r}</li>)}
                  {result.budgetIls !== null && <li>תקציב שזוהה: ₪{result.budgetIls.toLocaleString("he-IL")}</li>}
                </ul>
                <Link className="st-cta" href={result.href}>
                  {result.engine === "project" ? "לבנות תוכנית קנייה" : result.engine === "fit" ? "למצוא את החלק המתאים" : "לראות תוצאות בקטלוג"} <ArrowUpLeft size={18} aria-hidden="true" />
                </Link>
                {result.confidence === "low" && <p className="st-note">הזיהוי חלקי, ולכן הוצגה הפניה כללית. אפשר לנסח אחרת.</p>}
                {result.degradedFrom && <p className="st-note">{ENGINE_INFO[result.degradedFrom].name} עדיין לא זמין. בינתיים אפשר לחפש בקטלוג.</p>}
                {result.secondary.length > 0 && (
                  <div className="st-second">
                    <span>אולי התכוונתם גם ל:</span>
                    <ul>{result.secondary.map((s) => <li key={s.intent + s.href}><Link href={s.href}>{INTENT_LABEL[s.intent]}</Link></li>)}</ul>
                  </div>
                )}
              </>
            ) : (
              <p className="st-note">נסו לתאר מוצר, מטרה או דגם. למשל &quot;מצלמה בחצר בלי חשמל&quot; או &quot;מסנן ל Roborock S8&quot;.</p>
            )}
          </section>
        )}

        <section className="st-engines" aria-labelledby="st-e">
          <h2 id="st-e">ארבעה כלים, מערכת אחת</h2>
          <ul>
            {engines.map((e) => {
              const info = ENGINE_INFO[e], ready = ENGINE_READY[e];
              const body = (<><strong>{info.name}</strong><span>{info.line}</span><em>{ready ? "זמין" : "עדיין לא זמין"}</em></>);
              return <li key={e} className={ready ? "is-ready" : "is-soon"}>{ready && info.href ? <Link href={info.href}>{body}</Link> : <div>{body}</div>}</li>;
            })}
          </ul>
        </section>

        <section className="st-trust" aria-labelledby="st-t">
          <h2 id="st-t">איך זה עובד, ומה אנחנו לא עושים</h2>
          <ul>
            <li>המיון לפי כללים גלויים, ולא תשובה שהומצאה: רואים למה הגענו לכל הפניה.</li>
            <li>מחיר מוצג רק אם הספק החזיר אותו, עם מקור ושעת בדיקה. אין מחיר, אין מספר.</li>
            <li>התאמה מוצגת כמאומתת רק עם ראיה. אחרת היא מסומנת כהצהרת מוכר.</li>
            <li>חלק מהקישורים הם קישורי שותפים: אנחנו עשויים לקבל עמלה, והדירוג אינו נקבע לפיה. <Link href="/disclosure">פירוט</Link></li>
          </ul>
        </section>
      </main>
    </PublicShell>
  );
}
