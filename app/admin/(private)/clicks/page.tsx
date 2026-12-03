import { requireAdmin } from "../../../../lib/dealpilot/auth";
import { storeConfigured } from "../../../../lib/catalog-store/server";
import { clickReport, type ClickReport } from "../../../../lib/providers/server";
import { tcCategory } from "../../../../lib/providers/taxonomy";

export const dynamic = "force-dynamic";
const n = (v: number | null | undefined) => (v ?? 0).toLocaleString("he-IL");
const PROVIDER: Record<string, string> = { ksp: "KSP", aliexpress: "AliExpress" };
const PAGE: Record<string, string> = {
  "/go/ksp/home": "KSP · דף הבית", "/go/ksp/israel": "KSP · קטלוג ישראל", "/go/ksp/deals": "KSP · כל המוצרים",
  "/go/ksp/search": "KSP · חיפוש", "/go/ksp/brand": "KSP · עמוד מותג", "/go/ksp/fit": "KSP · התאמת אביזרים", "/go/ksp": "KSP · אחר",
  "/go": "AliExpress · עמוד מוצר", "/go/chargers": "AliExpress · השוואת מטענים", "/go/plan": "AliExpress · תוכנית קנייה",
  "/go/mission": "AliExpress · משימה", "/go/watch": "AliExpress · מעקב מחיר", "/go/promotions": "AliExpress · מבצעים", "/go/promotions-source": "AliExpress · מבצעים (קישור מקור)",
};
const catLabel = (c: string | null) => (!c || c === "unknown" ? "לא ידוע" : tcCategory(c)?.label ?? c);
const DAYS = [7, 30, 90];

/* Outbound clicks to providers. A click is a visit to the provider through an affiliate link: it is not
   an order and not a commission. Test clicks are excluded. No IP, cookie or user agent is stored. */
export default async function ClicksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const days = DAYS.includes(Number(sp.days)) ? Number(sp.days) : 30;
  let report: ClickReport | null = null, dbError: string | null = null;
  if (storeConfigured()) {
    try {
      report = await clickReport(days);
    } catch (e) {
      dbError = e instanceof Error && /^[A-Z0-9_]{3,60}$/.test(e.message) ? e.message : "DB_ERROR";
    }
  }
  const max = Math.max(1, ...(report?.by_day.map((d) => d.clicks) ?? [1]));
  return (
    <>
      <header className="dp-page-title">
        <div>
          <span className="dp-kicker">CLICKS</span>
          <h1>קליקים יוצאים לספקים</h1>
          <p className="dp-muted">כל מעבר מהאתר לספק דרך קישור שותפים. קליק אינו הזמנה ואינו עמלה: הכנסה מאומתת מופיעה רק ב־<a href="/admin/orders">הזמנות ועמלות</a>. קליקי בדיקה אינם נספרים, ולא נשמרים כתובת IP, עוגיות או פרטי דפדפן.</p>
        </div>
      </header>
      <nav className="dp-muted dp-range" aria-label="טווח ימים">
        טווח: {DAYS.map((d, i) => <span key={d}>{i ? " · " : ""}{d === days ? <strong aria-current="true">{d} ימים</strong> : <a href={`/admin/clicks?days=${d}`}>{d} ימים</a>}</span>)}
      </nav>
      {!storeConfigured() && <div className="dp-notice">מסד הנתונים אינו מוגדר בסביבה זו.</div>}
      {dbError && <div className="dp-notice" role="alert">לא ניתן לטעון את הדוח ({dbError}).</div>}
      {report && (
        <>
          <section className="dp-panel" aria-labelledby="clicks-total">
            <h2 id="clicks-total">סיכום {report.days} ימים</h2>
            <div className="dp-kpi-grid">
              <div className="dp-kpi"><strong>{n(report.total)}</strong><span>קליקים יוצאים</span></div>
              {Object.entries(PROVIDER).map(([k, label]) => <div className="dp-kpi" key={k}><strong>{n(report!.by_provider[k])}</strong><span>ל־{label}</span></div>)}
            </div>
            {report.total === 0 && <p className="dp-muted">עדיין אין קליקים בטווח הזה.</p>}
          </section>
          {report.by_day.length > 0 && (
            <section className="dp-panel" aria-labelledby="clicks-days">
              <h2 id="clicks-days">לפי יום</h2>
              <div className="dp-table-wrap"><table className="dp-table is-fit">
                <thead><tr><th scope="col">יום</th><th scope="col" style={{ width: "45%" }}><span className="sr-only">גרף</span></th><th scope="col">קליקים</th></tr></thead>
                <tbody>{report.by_day.map((d) => (
                  <tr key={d.day}><td dir="ltr">{d.day}</td>
                    <td aria-hidden="true"><span className="dp-bar" style={{ width: `${Math.round((d.clicks / max) * 100)}%` }} /></td><td>{n(d.clicks)}</td></tr>
                ))}</tbody>
              </table></div>
            </section>
          )}
          <>
            <section className="dp-panel" aria-labelledby="clicks-pages">
              <h2 id="clicks-pages">לפי עמוד מקור</h2>
              <div className="dp-table-wrap"><table className="dp-table is-fit">
                <thead><tr><th scope="col">עמוד</th><th scope="col">קליקים</th></tr></thead>
                <tbody>{report.by_page.map((p) => <tr key={p.page}><td>{PAGE[p.page] ?? p.page}</td><td>{n(p.clicks)}</td></tr>)}</tbody>
              </table></div>
            </section>
            <section className="dp-panel" aria-labelledby="clicks-cats">
              <h2 id="clicks-cats">לפי קטגוריה</h2>
              <div className="dp-table-wrap"><table className="dp-table is-fit">
                <thead><tr><th scope="col">קטגוריה</th><th scope="col">קליקים</th></tr></thead>
                <tbody>{report.by_category.map((c) => <tr key={c.category}><td>{catLabel(c.category)}</td><td>{n(c.clicks)}</td></tr>)}</tbody>
              </table></div>
            </section>
          </>
          <section className="dp-panel" aria-labelledby="clicks-products">
            <h2 id="clicks-products">מוצרים מובילים</h2>
            <div className="dp-table-wrap"><table className="dp-table is-fit">
              <thead><tr><th scope="col">ספק</th><th scope="col">מוצר</th><th scope="col" className="dp-hide-narrow">קטגוריה</th><th scope="col">קליקים</th></tr></thead>
              <tbody>{report.top_products.map((p) => (
                <tr key={p.provider + p.product_id}>
                  <td>{PROVIDER[p.provider] ?? p.provider}</td>
                  <td><span dir="auto">{p.name ?? "—"}</span> <small className="dp-muted" dir="ltr">#{p.product_id}</small></td>
                  <td className="dp-hide-narrow">{catLabel(p.category)}</td><td>{n(p.clicks)}</td>
                </tr>
              ))}</tbody>
            </table></div>
          </section>
        </>
      )}
    </>
  );
}
