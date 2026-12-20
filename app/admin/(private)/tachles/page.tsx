import Link from "next/link";
import { requireAdmin } from "../../../../lib/dealpilot/auth";
import { getCatalog } from "../../../../lib/aliexpress/catalog";
import { dashboard, purchasePlacementClicks, storeConfigured } from "../../../../lib/catalog-store/server";
import { PRODUCT_TYPES, visibleTypes } from "../../../../lib/preflight";
import { visibility } from "../../../../lib/preflight/approvals";
import { linesFromPlan, offerMap, type Listing } from "../../../../lib/tachles/project";
import { LEVEL_LABEL, templateReadiness } from "../../../../lib/tachles/readiness";
import { nowMs } from "../../../../lib/tachles/clock";
import { ENGINE_READY } from "../../../../lib/tachles/intent";
import { projectStats, specStats } from "../../../../lib/tachles/server";

export const dynamic = "force-dynamic";
const ENGINES = [["project", "PROJECT · תכננו לי קנייה", "/project/wireless-camera"], ["check", "CHECK · בדקו לי מוצר", "/check"], ["fit", "FIT · מצאו מה מתאים לי", "/fit"], ["home", "HOME · הבית שלי", "/home"]] as const;
const EVENT_LABEL: Record<string, string> = {
  search: "חיפושים", no_results: "ללא תוצאה", project_started: "התחלת פרויקט", check_started: "התחלת בדיקה", check_completed: "בדיקה הושלמה",
  home_item_added: "מוצר נוסף לבית", home_return: "חזרה לבית", budget_changed: "שינוי תקציב", product_removed: "הסרת מוצר",
  alternative_selected: "בחירת חלופה", project_shared: "שיתוף פרויקט", no_solution: "אין פתרון",
};

export default async function TachlesHub() {
  await requireAdmin();
  const ready = storeConfigured();
  const [catalog, stats, specs, clicks, dash] = await Promise.all([
    getCatalog(), projectStats(30), specStats(), purchasePlacementClicks().catch(() => null), ready ? dashboard().catch(() => null) : Promise.resolve(null),
  ]);
  const listings: Listing[] = catalog.items.map((i) => ({ id: i.id, title: i.title, price: i.price, currency: i.currency, affiliateUrl: i.affiliateUrl, priceObservedAt: i.priceObservedAt ?? null, priceStatus: i.priceStatus }));
  const now = nowMs();
  const shown = new Set(visibleTypes().map((t) => t.id));
  const readiness = PRODUCT_TYPES.map((t) => {
    const lines = linesFromPlan(t, {}, offerMap(t, listings, PRODUCT_TYPES));
    return { t, approved: visibility("type:" + t.id).status === "approved", public: shown.has(t.id), r: templateReadiness(t.id, lines, now, visibility("type:" + t.id).status === "approved") };
  });
  const byEngine = new Map<string, { event: string; n: number }[]>();
  if (stats.available) for (const r of stats.data) (byEngine.get(r.engine) ?? byEngine.set(r.engine, []).get(r.engine)!).push({ event: r.event, n: Number(r.n) });
  const specTotals = specs.available ? specs.data.reduce<Record<string, number>>((m, s) => ((m[s.status] = (m[s.status] ?? 0) + Number(s.n)), m), {}) : null;
  const needsAttention: string[] = [];
  if (!ready) needsAttention.push("אין חיבור למסד הנתונים בסביבה הזו: מדידה, מפרטים וקליקים לא זמינים.");
  if (!stats.available) needsAttention.push("מדידת המנועים כבויה: המיגרציה 20261213120000 ממתינה לאישור החלה בייצור.");
  if (dash && dash.totals.published_without_current_price > 0) needsAttention.push(`${dash.totals.published_without_current_price} מוצרים מפורסמים בלי מחיר עדכני (תור רענון מחירים).`);
  if (specTotals && (specTotals.unverified ?? 0) > 0) needsAttention.push(`${specTotals.unverified} מפרטים ממתינים לאימות.`);
  needsAttention.push("הכנסה מאומתת: לא ידוע. אין דוחות עמלות מיובאים, ולכן לא מוצג שום סכום (לא אפס).");
  return (
    <>
      <header className="dp-page-title"><div><h1>מרכז הניהול של ״מה שווה״</h1>
        <p className="dp-muted">מה דורש טיפול, מה עובד אוטומטית ומה עדיין לא מוכן. מספרים חסרים מוצגים כ״לא ידוע״ ולא כאפס.</p></div></header>

      <section className="dp-panel" aria-labelledby="h-attn"><h2 id="h-attn">דורש טיפול</h2><ul>{needsAttention.map((x) => <li key={x}>{x}</li>)}</ul></section>

      <section className="dp-panel" aria-labelledby="h-eng"><h2 id="h-eng">המנועים (30 ימים, ספירות אנונימיות)</h2>
        <table className="dp-table"><thead><tr><th>מנוע</th><th>סטטוס</th><th>אירועים</th></tr></thead><tbody>
          {ENGINES.map(([k, label, href]) => <tr key={k}><td><Link href={href}>{label}</Link></td><td>{ENGINE_READY[k] ? "פעיל (נבדק על נתוני בדיקה)" : "לא מוכן"}</td>
            <td>{stats.available ? ((byEngine.get(k) ?? []).map((e) => `${EVENT_LABEL[e.event] ?? e.event}: ${e.n}`).join(" · ") || "אין אירועים עדיין") : "לא ידוע (המדידה כבויה)"}</td></tr>)}
        </tbody></table></section>

      <section className="dp-panel" aria-labelledby="h-rd"><h2 id="h-rd">מוכנות תבניות פרויקט</h2>
        <table className="dp-table"><thead><tr><th>תבנית</th><th>פומבית</th><th>רמת מוכנות</th><th>למה</th></tr></thead><tbody>
          {readiness.map(({ t, public: pub, r }) => <tr key={t.id}><td><Link href={"/project/" + t.id}>{t.name}</Link></td><td>{pub ? "כן" : "לא (טיוטה)"}</td><td>{LEVEL_LABEL[r.level]}</td><td className="dp-muted">{r.reasons[0] ?? "—"}</td></tr>)}
        </tbody></table>
        <p className="dp-muted">״מוכן לקנייה מלאה״ דורש מחיר טרי, מפרט ותאימות מאומתים לכל רכיב חובה. עד אז התבנית מציגה תכנון בלבד.</p></section>

      <section className="dp-panel" aria-labelledby="h-rev"><h2 id="h-rev">קליקים והכנסות</h2>
        <p>קליקים אינם רכישות ואינם עמלות. קליקים לרכישה (30 ימים, ללא בדיקות): {clicks ? clicks.map((c) => `${c.placement}: ${c.count ?? "לא ידוע"}`).join(" · ") : "לא ידוע (אין חיבור)"}.</p>
        <p><b>רכישות ועמלות מאומתות: לא ידוע.</b> לייבוא דוח עמלות (CSV) <Link href="/admin/orders">עברו להזמנות ועמלות</Link>.</p></section>

      <section className="dp-panel" aria-labelledby="h-more"><h2 id="h-more">כלי ניהול</h2>
        <ul><li><Link href="/admin/specs">מפרטים ותור אימות</Link>{specTotals ? ` · ממתינים: ${specTotals.unverified ?? 0}, מאומתים: ${specTotals.verified ?? 0}` : " · לא זמין עד החלת המיגרציה"}</li>
          <li><Link href="/admin/fit">התאמות FIT</Link></li><li><Link href="/admin/catalog">קטלוג ומחירים</Link></li><li><Link href="/admin/providers">ספקים</Link></li>
          <li><Link href="/admin/automations">אוטומציות</Link></li><li><Link href="/admin/clicks">קליקים וביצועים</Link></li></ul>
        <p className="dp-muted">SEO: Search Console טרם חובר, ראו docs/tachles-2/16-search-console.md. עמודי המנועים החדשים מסומנים noindex עד אימוץ.</p></section>
    </>
  );
}
