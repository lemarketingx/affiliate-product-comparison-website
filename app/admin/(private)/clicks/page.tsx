import { requireAdmin } from "../../../../lib/dealpilot/auth";
import { storeConfigured } from "../../../../lib/catalog-store/server";
import { clickReport, performanceReport, type ClickReport, type PerformanceReport } from "../../../../lib/providers/server";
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
// FIT purchase clicks: /go/fit/<brand>/<model>/<kind> for both stores (the store is in the provider column).
const pageLabel = (p: string) => PAGE[p] ?? (p.startsWith("/go/fit") ? "התאמת אביזרים" + (p.length > 8 ? " · " + p.slice(8) : "") : p);
const catLabel = (c: string | null) => (!c || c === "unknown" ? "לא ידוע" : tcCategory(c)?.label ?? c);
const DAYS = [7, 30, 90];
const pct = (num: number, den: number) => (den > 0 ? (Math.round((num / den) * 1000) / 10).toLocaleString("he-IL") + "%" : "—");
const ils = (v: number) => "₪" + Number(v).toLocaleString("he-IL", { maximumFractionDigits: 2 });
const date = (v: string | null) => (v ? new Date(v).toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem" }) : "—");

/* Outbound clicks to providers. A click is a visit to the provider through an affiliate link: it is not
   an order and not a commission. Test clicks are excluded. No IP, cookie or user agent is stored. */
export default async function ClicksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const days = DAYS.includes(Number(sp.days)) ? Number(sp.days) : 30;
  let report: ClickReport | null = null, perf: PerformanceReport | null = null, dbError: string | null = null;
  if (storeConfigured()) {
    try {
      [report, perf] = await Promise.all([clickReport(days), performanceReport(days)]);
    } catch (e) {
      dbError = e instanceof Error && /^[A-Z0-9_]{3,60}$/.test(e.message) ? e.message : "DB_ERROR";
    }
  }
  const daily = new Map<string, Record<string, number>>();
  for (const r of perf?.clicks_by_day ?? []) daily.set(r.day, { ...(daily.get(r.day) ?? {}), [r.provider]: r.clicks });
  const dayRows = [...daily.entries()].sort(([a], [b]) => (a < b ? 1 : -1));
  const max = Math.max(1, ...dayRows.map(([, v]) => Object.values(v).reduce((x, y) => x + y, 0)));
  return (
    <>
      <header className="dp-page-title">
        <div>
          <span className="dp-kicker">PERFORMANCE</span>
          <h1>ביצועים: קליקים, הכנסות ובריאות הקטלוג</h1>
          <p className="dp-muted">קליק הוא מעבר לספק דרך קישור שותפים, ואינו הזמנה או עמלה. הכנסה ושיעור המרה מוצגים רק מדוחות שהספק מסר (<a href="/admin/orders">הזמנות ועמלות</a>). צפיות וקליקים נספרים בלי כתובת IP, עוגיות או פרטי דפדפן; קליקי בדיקה ובוטים אינם נספרים.</p>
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
          {perf && (
            <section className="dp-panel" aria-labelledby="perf-revenue">
              <h2 id="perf-revenue">הכנסות מעמלות והמרות</h2>
              {perf.revenue.length ? (
                <div className="dp-table-wrap"><table className="dp-table is-fit">
                  <thead><tr><th scope="col">ספק</th><th scope="col">הזמנות</th><th scope="col">שיעור המרה</th><th scope="col">עמלה ממתינה</th><th scope="col">עמלה ששולמה</th></tr></thead>
                  <tbody>{perf.revenue.map((r) => (
                    <tr key={r.provider}><td>{PROVIDER[r.provider] ?? r.provider}</td><td>{n(r.orders)}</td>
                      <td title={`${n(r.orders)} הזמנות מתוך ${n(r.clicks)} קליקים`}>{pct(r.orders, r.clicks)}</td>
                      <td>{ils(r.commission_pending)}</td><td>{ils(r.commission_paid)}</td></tr>
                  ))}</tbody>
                </table></div>
              ) : <p className="dp-muted">אין עדיין נתוני עסקאות מהספקים בטווח הזה, ולכן לא מוצגים הכנסה או שיעור המרה. דוח התחשבנות של KSP נקלט ב־<a href="/admin/providers">ספקים</a>; עמלות AliExpress מופיעות ב־<a href="/admin/orders">הזמנות ועמלות</a>.</p>}
            </section>
          )}
          {perf && (
            <section className="dp-panel" aria-labelledby="perf-health">
              <h2 id="perf-health">בריאות הקטלוג</h2>
              <div className="dp-kpi-grid">
                <div className="dp-kpi"><strong>{n(perf.price_expiry.within_3_days)}</strong><span>עדכון מומלץ תוך 3 ימים</span></div>
                <div className="dp-kpi"><strong>{n(perf.price_expiry.within_7_days)}</strong><span>עדכון מומלץ תוך 7 ימים</span></div>
                <div className="dp-kpi"><strong>{n(perf.price_expiry.expired)}</strong><span>מחירים ישנים לעדכון</span></div>
                <div className="dp-kpi"><strong>{n(perf.missing_images.published + perf.missing_images.held)}</strong><span>בלי תמונה</span></div>
              </div>
              <p className="dp-muted">מחיר שלא עודכן {perf.price_expiry.pause_days} ימים מסומן לעדכון בניהול בלבד. מוצרים נשארים גלויים; מועד העדכון המומלץ הבא: {date(perf.price_expiry.first_expiry)}.</p>
              {perf.missing_images.items.length > 0 && (
                <details><summary>מוצרים בלי תמונה ({n(perf.missing_images.items.length)} ראשונים)</summary>
                  <ul>{perf.missing_images.items.map((i) => <li key={i.external_id}><span dir="auto">{i.name}</span> <small className="dp-muted" dir="ltr">#{i.external_id}</small> · {i.status === "published" ? "מפורסם" : "טיוטה"}</li>)}</ul>
                </details>
              )}
            </section>
          )}
          {dayRows.length > 0 && (
            <section className="dp-panel" aria-labelledby="clicks-days">
              <h2 id="clicks-days">קליקים לפי יום וספק</h2>
              <div className="dp-table-wrap"><table className="dp-table is-fit">
                <thead><tr><th scope="col">יום</th><th scope="col">KSP</th><th scope="col">AliExpress</th><th scope="col" className="dp-hide-narrow" style={{ width: "35%" }}><span className="sr-only">גרף</span></th></tr></thead>
                <tbody>{dayRows.map(([day, v]) => (
                  <tr key={day}><td dir="ltr">{day}</td><td>{n(v.ksp)}</td><td>{n(v.aliexpress)}</td>
                    <td aria-hidden="true" className="dp-hide-narrow"><span className="dp-bar" style={{ width: `${Math.round((((v.ksp ?? 0) + (v.aliexpress ?? 0)) / max) * 100)}%` }} /></td></tr>
                ))}</tbody>
              </table></div>
            </section>
          )}
          {perf && (
            <section className="dp-panel" aria-labelledby="perf-ctr">
              <h2 id="perf-ctr">שיעור הקלקה לפי עמוד</h2>
              <p className="dp-muted">צפייה נספרת פעם אחת לכל ביקור בעמוד שבו מוצגים מוצרים. הספירה התחילה בעדכון של 3.12.2026, ולכן בימים הראשונים השיעור חלקי.</p>
              <div className="dp-table-wrap"><table className="dp-table is-fit">
                <thead><tr><th scope="col">עמוד</th><th scope="col">צפיות</th><th scope="col">קליקים</th><th scope="col">שיעור הקלקה</th></tr></thead>
                <tbody>{perf.ctr_by_page.map((r) => <tr key={r.page}><td>{pageLabel(r.page)}</td><td>{n(r.views)}</td><td>{n(r.clicks)}</td><td>{r.views ? pct(r.clicks, r.views) : "—"}</td></tr>)}</tbody>
              </table></div>
              {perf.ctr_by_product.length > 0 && (
                <>
                  <h3>עמודי מוצר (AliExpress)</h3>
                  <div className="dp-table-wrap"><table className="dp-table is-fit">
                    <thead><tr><th scope="col">מוצר</th><th scope="col">צפיות</th><th scope="col">קליקים</th><th scope="col">שיעור הקלקה</th></tr></thead>
                    <tbody>{perf.ctr_by_product.map((r) => <tr key={r.product_id}><td><span dir="auto">{r.name ?? "—"}</span> <small className="dp-muted" dir="ltr">#{r.product_id}</small></td><td>{n(r.views)}</td><td>{n(r.clicks)}</td><td>{pct(r.clicks, r.views)}</td></tr>)}</tbody>
                  </table></div>
                </>
              )}
            </section>
          )}
          <>
            <section className="dp-panel" aria-labelledby="clicks-pages">
              <h2 id="clicks-pages">לפי עמוד מקור</h2>
              <div className="dp-table-wrap"><table className="dp-table is-fit">
                <thead><tr><th scope="col">עמוד</th><th scope="col">קליקים</th></tr></thead>
                <tbody>{report.by_page.map((p) => <tr key={p.page}><td>{pageLabel(p.page)}</td><td>{n(p.clicks)}</td></tr>)}</tbody>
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
