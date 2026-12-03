import { requireAdmin } from "../../../../lib/dealpilot/auth";
import { storeConfigured } from "../../../../lib/catalog-store/server";
import { adminOfferPage, catalogHealth, kspPublic, OFFER_ALERT_DAYS, OFFER_PAUSE_DAYS, offerSummary, type CatalogHealth } from "../../../../lib/providers/server";
import { TC_CATEGORIES, isTcSlug, tcCategory } from "../../../../lib/providers/taxonomy";
import PublishEligible from "./publish-eligible";
import { offerPriceView } from "../../../../lib/providers/offers";
import ProvidersManager from "./providers-manager";

export const dynamic = "force-dynamic";
const ISSUES: Record<string, string> = { stale: `מחיר לא עודכן ${OFFER_ALERT_DAYS}+ ימים`, no_image: "אין תמונה", no_price: "אין מחיר", no_category: "אין קטגוריה", bad_name: "שם לא תקין", restricted: "מוגבל לקידום" };
const n = (v: number | null | undefined) => (v ?? 0).toLocaleString("he-IL");
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem", dateStyle: "short", timeStyle: "short" }) : "—");

export default async function ProvidersPage({ searchParams }: { searchParams: Promise<Record<string,string|string[]|undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0,100) : "";
  const status = typeof sp.status === "string" && ["draft","published","disabled"].includes(sp.status) ? sp.status : "";
  const tc = typeof sp.tc === "string" && isTcSlug(sp.tc) ? sp.tc : "";
  const issue = typeof sp.issue === "string" && Object.hasOwn(ISSUES, sp.issue) ? sp.issue : "";
  const page = Math.max(1, Math.min(5000, typeof sp.page === "string" && /^\d+$/.test(sp.page) ? Number(sp.page) : 1));
  const href = (n: number) => "/admin/providers?" + new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), ...(tc ? { tc } : {}), ...(issue ? { issue } : {}), page: String(n) }).toString();
  const configured = storeConfigured();
  let summary = null, health: CatalogHealth | null = null, result: Awaited<ReturnType<typeof adminOfferPage>> = { items: [], total: 0 }, dbError: string | null = null;
  if (configured) {
    try {
      [summary, result, health] = await Promise.all([offerSummary(), adminOfferPage({ page, q, status, tc, issue }), catalogHealth()]);
    } catch (e) {
      // Usually the provider-offers migration has not been applied yet.
      dbError = e instanceof Error && /^[A-Z0-9_]{3,60}$/.test(e.message) ? e.message : "DB_ERROR";
    }
  }
  const ksp = summary?.providers.find((p) => p.provider === "ksp");
  const now = new Date();
  const rows = result.items.map((o) => ({ ...o, view: offerPriceView(o, now) }));
  return (
    <>
      <header className="dp-page-title">
        <div>
          <span className="dp-kicker">PROVIDERS</span>
          <h1>ספקים: AliExpress ו־KSP</h1>
          <p className="dp-muted">מוצרי KSP נקלטים ידנית מממשק השותפים עד לקבלת מפתח API. כל מוצר נשמר כטיוטה. מוצר כשיר (מחיר, תמונה מ־KSP, שם, קטגוריה, לא מוגבל) מתפרסם בלחיצה אחת. המחיר מוצג עם מועד העדכון, ומוצר שמחירו לא עודכן {OFFER_PAUSE_DAYS} ימים מושהה מהאתר אוטומטית.</p>
        </div>
      </header>
      <section className="dp-panel" aria-labelledby="prov-status">
        <h2 id="prov-status">מצב קטלוג KSP</h2>
        {health && health.paused > 0 && <div className="dp-notice" role="alert">{n(health.paused)} מוצרים פעילים מושהים מהאתר: המחיר שלהם לא עודכן {OFFER_PAUSE_DAYS} ימים. ייבאו מחירים עדכניים (&quot;עדכון מחירים מרוכז&quot;) כדי להחזיר אותם.</div>}
        {health && health.stale > health.paused && <div className="dp-notice">{n(health.stale - health.paused)} מוצרים פעילים עם מחיר בן {OFFER_ALERT_DAYS}+ ימים. הם יושהו אוטומטית אחרי {OFFER_PAUSE_DAYS} ימים בלי עדכון.</div>}
        <div className="dp-kpi-grid">
          <div className="dp-kpi"><strong>{n(health?.total)}</strong><span>מוצרים במסד</span></div>
          <div className="dp-kpi"><strong>{n(health?.published)}</strong><span>פעילים{health ? ` · ${n(health.published - health.paused)} מוצגים` : ""}</span></div>
          <div className="dp-kpi"><strong>{n(health?.draft)}</strong><span>טיוטות · {n(health?.eligible)} כשירות לפרסום</span></div>
          <div className="dp-kpi"><strong>{n(health?.disabled)}</strong><span>מושבתים</span></div>
          <div className="dp-kpi"><strong>{n(health?.no_price)}</strong><span>בלי מחיר</span></div>
          <div className="dp-kpi"><strong>{n(health?.no_image)}</strong><span>בלי תמונה</span></div>
          <div className="dp-kpi"><strong>{n(health?.stale)}</strong><span>צריכים עדכון מחיר ({OFFER_ALERT_DAYS}+ ימים)</span></div>
          <div className="dp-kpi"><strong>{n(health?.brands)}</strong><span>מותגים בפעילים</span></div>
        </div>
        <p className="dp-muted">מחיר ותיק ביותר בין הפעילים: {fmt(health?.oldest_published_price ?? null)} · עדכון מחיר אחרון: {fmt(health?.newest_price ?? null)} · ייבוא אחרון: {fmt(ksp?.last_import ?? null)} · קליקים ל־KSP ב־30 יום: {summary?.clicks_30d?.ksp ?? 0} · AliExpress: {summary?.clicks_30d?.aliexpress ?? "—"} (מנוהל ב־<a href="/admin/catalog">קטלוג AliExpress</a>)</p>
        {health && Object.keys(health.held).length > 0 && <p className="dp-muted">טיוטות שנשארות טיוטה: {Object.entries(health.held).map(([k, v]) => <a key={k} href={"/admin/providers?issue=" + k}>{ISSUES[k] ?? k}: {n(v)}</a>).reduce<React.ReactNode[]>((acc, el, i) => (i ? [...acc, " · ", el] : [el]), [])}</p>}
        {configured && !dbError && <PublishEligible eligible={health?.eligible ?? null} />}
        <p className="dp-muted">הצגה לגולשים: {kspPublic() ? "פעילה בסביבה זו" : "כבויה בייצור (DEALPILOT_KSP_PUBLIC)"} · חיבור: {!configured ? "מסד נתונים לא מוגדר" : dbError ? `שגיאה (${dbError})` : "ייבוא מממשק השותפים (אין עדיין זכאות ל־API)"} · עמלה משוערת מוצגת כאן בלבד ואינה הכנסה.</p>
        {dbError && <div className="dp-notice">טבלת ההצעות לא נגישה. ייתכן שה־migrations של KSP עוד לא הוחלו על Supabase.</div>}
        {health && health.by_category.length > 0 && <details><summary>פילוח לפי קטגוריה</summary>
          <div className="dp-table-wrap"><table className="dp-table">
            <thead><tr><th>קטגוריה</th><th>סה״כ</th><th>פעילים</th><th>טיוטות</th><th>מושבתים</th><th>עמלה ממוצעת % (משוער)</th></tr></thead>
            <tbody>{health.by_category.map((c) => <tr key={c.tc}><td>{c.tc === "—" ? "ללא קטגוריה" : <a href={"/admin/providers?tc=" + c.tc}>{tcCategory(c.tc)?.short ?? c.tc}</a>}</td><td>{n(c.total)}</td><td>{n(c.published)}</td><td>{n(c.draft)}</td><td>{n(c.disabled)}</td><td>{c.avg_commission_percent ?? "—"}</td></tr>)}</tbody>
          </table></div></details>}
      </section>
      <section className="dp-panel" aria-labelledby="prov-revenue">
        <h2 id="prov-revenue">הכנסות מאומתות מ־KSP</h2>
        {(() => {
          const r = summary?.revenue?.find((x) => x.provider === "ksp");
          const clicks = summary?.clicks_30d?.ksp ?? 0;
          if (!r) return <p className="dp-muted">אין עדיין דוח הזמנות. ייבאו את דוח ההזמנות הרשמי מממשק השותפים (למטה, &quot;דוח הזמנות ועמלות&quot;). הקלקות אינן הזמנות, ועמלה משוערת אינה הכנסה.</p>;
          const n = (v: number | string) => "₪" + Number(v).toLocaleString("he-IL", { maximumFractionDigits: 2 });
          return (
            <div className="dp-table-wrap"><table className="dp-table">
              <thead><tr><th>הזמנות</th><th>ממתינות</th><th>שולמו</th><th>בוטלו</th><th>עמלה ממתינה</th><th>עמלה ששולמה</th><th>עמלה שבוטלה</th><th>הזמנה אחרונה</th></tr></thead>
              <tbody><tr><td>{r.orders}</td><td>{r.pending_orders}</td><td>{r.paid_orders}</td><td>{r.canceled_orders}</td><td>{n(r.commission_pending)}</td><td>{n(r.commission_paid)}</td><td>{n(r.commission_canceled)}</td><td>{fmt(r.last_order)}</td></tr></tbody>
            </table>
            <p className="dp-muted">הקלקות ל־KSP ב־30 יום: {clicks}. סכומי העמלה כאן הם מכל הדוחות שיובאו; הכנסה לקליק תוצג רק כשיהיו הזמנות ששולמו ואותו חלון זמן להקלקות ולהזמנות.</p></div>
          );
        })()}
      </section>
      <section className="dp-panel" aria-label="חיפוש ודפדוף בקטלוג KSP">
        <form method="get" action="/admin/providers">
          <label>חיפוש <input name="q" defaultValue={q} maxLength={100} placeholder="שם, מק״ט, UIN או קטגוריה" /></label>
          <label>סטטוס <select name="status" defaultValue={status}><option value="">הכל</option><option value="draft">טיוטה</option><option value="published">פעיל</option><option value="disabled">מושבת</option></select></label>
          <label>קטגוריה <select name="tc" defaultValue={tc}><option value="">הכל</option>{TC_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.short}</option>)}</select></label>
          <label>בעיה <select name="issue" defaultValue={issue}><option value="">הכל</option>{Object.entries(ISSUES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <button type="submit">חיפוש</button>
        </form>
        <p>סה״כ {result.total.toLocaleString("he-IL")} מוצרים בתוצאות · עמוד {page} מתוך {Math.max(1,Math.ceil(result.total/100))}</p>
        <nav aria-label="עמודי ניהול KSP">
          {page > 1 && <a className="btn btn-light" href={href(page-1)}>הקודם</a>}{" "}
          {page * 100 < result.total && <a className="btn btn-light" href={href(page+1)}>הבא</a>}
          {page > 1 && <a href={href(1)}> עמוד ראשון</a>}
        </nav>
      </section>
      <ProvidersManager key={JSON.stringify([q,status,tc,issue,page])}
        offers={rows.map((o) => ({ id: o.external_id, name: o.name, brand: o.brand, model: o.model, status: o.status, price: o.price === null ? null : Number(o.price), listPrice: o.list_price === null ? null : Number(o.list_price), priceStatus: o.view.status, verifiedAt: fmt(o.verified_at), commission: o.commission_amount === null ? null : Number(o.commission_amount), commissionPercent: o.commission_percent === null ? null : Number(o.commission_percent), url: o.affiliate_url, hasImage: !!o.image_url }))}
        log={(summary?.recent ?? []).map((l) => ({ id: l.id, at: fmt(l.created_at), action: l.action, count: l.count, detail: JSON.stringify(l.detail ?? {}).slice(0, 160) }))}
        enabled={configured && !dbError}
      />
    </>
  );
}
