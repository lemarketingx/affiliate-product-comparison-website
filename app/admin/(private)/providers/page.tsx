import { requireAdmin } from "../../../../lib/dealpilot/auth";
import { storeConfigured } from "../../../../lib/catalog-store/server";
import { adminOffers, kspPublic, offerSummary } from "../../../../lib/providers/server";
import { OFFER_PRICE_MAX_AGE_HOURS, offerPriceView } from "../../../../lib/providers/offers";
import ProvidersManager from "./providers-manager";

export const dynamic = "force-dynamic";
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem", dateStyle: "short", timeStyle: "short" }) : "—");

export default async function ProvidersPage() {
  await requireAdmin();
  const configured = storeConfigured();
  let summary = null, offers: Awaited<ReturnType<typeof adminOffers>> = [], dbError: string | null = null;
  if (configured) {
    try {
      [summary, offers] = await Promise.all([offerSummary(), adminOffers()]);
    } catch (e) {
      // Usually the provider-offers migration has not been applied yet.
      dbError = e instanceof Error && /^[A-Z0-9_]{3,60}$/.test(e.message) ? e.message : "DB_ERROR";
    }
  }
  const ksp = summary?.providers.find((p) => p.provider === "ksp");
  const now = new Date();
  const rows = offers.map((o) => ({ ...o, view: offerPriceView(o, now) }));
  return (
    <>
      <header className="dp-page-title">
        <div>
          <span className="dp-kicker">PROVIDERS</span>
          <h1>ספקים: AliExpress ו־KSP</h1>
          <p className="dp-muted">מוצרי KSP נקלטים ידנית מממשק השותפים עד לקבלת מפתח API. כל מוצר נשמר כטיוטה ומתפרסם רק עם מחיר שאומת.</p>
        </div>
      </header>
      <section className="dp-panel" aria-labelledby="prov-status">
        <h2 id="prov-status">מצב ספקים</h2>
        <div className="dp-table-wrap">
          <table className="dp-table">
            <thead><tr><th>ספק</th><th>חיבור</th><th>API</th><th>טיוטות</th><th>פעילים</th><th>מושבתים</th><th>דורשים בדיקת מחיר</th><th>אימות פג (&gt;{OFFER_PRICE_MAX_AGE_HOURS} ש׳)</th><th>עדכון אחרון</th><th>קליקים 30 יום</th></tr></thead>
            <tbody>
              <tr><td>AliExpress</td><td>API רשמי</td><td>פעיל</td><td colSpan={6}>מנוהל ב־<a href="/admin/catalog">קטלוג, ייבוא ומחירים</a></td><td>{summary?.clicks_30d?.aliexpress ?? "—"}</td></tr>
              <tr><td>KSP</td><td>{!configured ? "מסד נתונים לא מוגדר" : dbError ? `שגיאה (${dbError})` : "ייבוא ידני"}</td><td>אין זכאות עדיין (שנה בתוכנית או תשלום ראשון)</td>
                <td>{ksp?.draft ?? 0}</td><td>{ksp?.published ?? 0}</td><td>{ksp?.disabled ?? 0}</td><td>{ksp?.needs_price_check ?? 0}</td><td>{ksp?.verification_expired ?? 0}</td><td>{fmt(ksp?.last_import ?? null)}</td><td>{summary?.clicks_30d?.ksp ?? 0}</td></tr>
            </tbody>
          </table>
        </div>
        <p className="dp-muted">הצגה לגולשים: {kspPublic() ? "פעילה בסביבה זו" : "כבויה בייצור (DEALPILOT_KSP_PUBLIC)"} · עמלה משוערת מוצגת כאן בלבד ואינה הכנסה. הכנסה מאומתת תגיע מדוחות KSP.</p>
        {dbError && <div className="dp-notice">טבלת ההצעות לא נגישה. ייתכן שה־migration ‏<code>20261202120000_provider_offers.sql</code> עוד לא הוחל על Supabase.</div>}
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
      <ProvidersManager
        offers={rows.map((o) => ({ id: o.external_id, name: o.name, brand: o.brand, model: o.model, status: o.status, price: o.price === null ? null : Number(o.price), listPrice: o.list_price === null ? null : Number(o.list_price), priceStatus: o.view.status, verifiedAt: fmt(o.verified_at), commission: o.commission_amount === null ? null : Number(o.commission_amount), commissionPercent: o.commission_percent === null ? null : Number(o.commission_percent), url: o.affiliate_url, hasImage: !!o.image_url }))}
        log={(summary?.recent ?? []).map((l) => ({ id: l.id, at: fmt(l.created_at), action: l.action, count: l.count, detail: JSON.stringify(l.detail ?? {}).slice(0, 160) }))}
        enabled={configured && !dbError}
      />
    </>
  );
}
