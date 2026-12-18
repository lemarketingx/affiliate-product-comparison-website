import { withHandoff } from "../lib/tachles/handoff";
import Link from "next/link";
import { ClipboardList, ScanSearch, PlugZap, House, Search, Globe, MapPin } from "lucide-react";
import { routeIntent, type Engine } from "../lib/tachles/intent";

const ICON = { project: ClipboardList, check: ScanSearch, fit: PlugZap, home: House, catalog: Search } as const;
const LABEL: Record<Engine, string> = { project: "תכנון קנייה", check: "בדיקת כדאיות", fit: "בדיקת התאמה", home: "הבית שלי", catalog: "חיפוש בקטלוג" };

/* Next steps for a search, from the deterministic intent router (no AI, no data of its own). It fills the space
   under a short result list with real options: the engine that fits the words, a value check and widening the
   search. It never invents products, prices or counts. */
export function SearchAssist({ q, resultCount }: { q: string; resultCount: number | null }) {
  const ret = "/search?q=" + encodeURIComponent(q.slice(0, 200));
  const query = q.trim();
  if (!query) return null;
  const route = routeIntent(query);
  const routes = [route, ...route.secondary].filter((r, i, a) => r.engine !== "catalog" && a.findIndex((x) => x.href === r.href) === i);
  const enc = encodeURIComponent(query.slice(0, 120));
  const none = resultCount === 0;
  return (
    <section className="bl-wrap rd-assist" aria-labelledby="rd-assist-title">
      <h2 id="rd-assist-title">{none ? "לא מצאנו התאמה ישירה. מה אפשר לעשות?" : "הצעדים הבאים לחיפוש הזה"}</h2>
      <ul className="rd-assist-list">
        {routes.map((r) => { const Icon = ICON[r.engine]; return (
          <li key={r.href}><Link className="rd-assist-card" href={withHandoff(r.href, { from: "search", ret })}>
            <Icon aria-hidden="true" /><strong>{LABEL[r.engine]}</strong>
            <span>{r.reasons[0] ?? "נמשיך עם מה שכתבתם, בלי להקליד שוב."}</span>
          </Link></li>
        ); })}
        <li><Link className="rd-assist-card" href={withHandoff("/check?q=" + enc, { from: "search", ret })}><ScanSearch aria-hidden="true" /><strong>בדקו כדאיות לפני קנייה</strong><span>מחיר, עלות כוללת לישראל והיסטוריית מחיר, אם נשמרה.</span></Link></li>
        <li><Link className="rd-assist-card" href={"/search?market=abroad&q=" + enc}><Globe aria-hidden="true" /><strong>הרחיבו לחו״ל</strong><span>אותו חיפוש בקטלוג AliExpress.</span></Link></li>
        <li><Link className="rd-assist-card" href={"/search?market=il&q=" + enc}><MapPin aria-hidden="true" /><strong>הרחיבו לחנויות בישראל</strong><span>אותו חיפוש בקטלוג KSP.</span></Link></li>
      </ul>
      {none && <p className="rd-assist-note">נסו שם דגם או מותג בלבד, או תארו מה אתם רוצים לעשות. אין תוצאות אקראיות כדי למלא את העמוד.</p>}
    </section>
  );
}
