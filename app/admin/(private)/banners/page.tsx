import { requireAdmin } from "../../../../lib/dealpilot/auth";
import { getBannerSnapshot, redirectChecks, type BannerStatus } from "../../../../lib/aliexpress/banners";
import { ATTRIBUTION, PORTAL_BANNERS } from "../../../../lib/aliexpress/banner-config";
import VerifyButton from "./verify-button";
import ProbeButton from "./probe-button";
import { maskLink } from "../../../../lib/aliexpress/promo-parse";
import { getCatalog } from "../../../../lib/aliexpress/catalog";
import { getCouponProbe } from "../../../../lib/aliexpress/coupon-probe";
import { Suspense } from "react";

export const dynamic = "force-dynamic";
const STATUS: Record<BannerStatus, string> = {
  published: "מפורסם (קישור תקין)",
  blocked: "חסום",
  expired: "הסתיים · הוסר",
  upcoming: "טרם התחיל",
  fallback: "חלופה",
};
const SOURCE = { portals: "AliExpress Portals (ייבוא ידני)", featuredpromo: "Affiliate API · featuredpromo", category: "קטגוריה" } as const;
const d = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("he-IL", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" }).format(new Date(iso)) : "לא דווח";

async function CouponProbe() {
  const { items } = await getCatalog();
  const probe = await getCouponProbe(items);
  if (!probe) return <p>עדיין אין חיבור או מוצרים זמינים לבדיקה.</p>;
  return <>
    <p>בדיקה של {probe.productsChecked} מוצרים · {d(probe.checkedAt)}</p>
    <ul>{probe.results.map((row) => <li key={row.profile}><code dir="ltr">{row.profile}</code> {row.status === "ok" && "offers" in row
      ? `· ${row.productsReturned} מוצרים חזרו · ${row.offers} הצעות · ${row.codes} קודים כלליים` : <code dir="ltr">{row.status}</code>}</li>)}</ul>
    <p className="dp-muted">הבדיקה מחפשת קופונים לפי יעד המשלוח. בלעדיות לחשבון אפשר לאמת דרך AliExpress Portals.</p>
  </>;
}

export default async function BannersPage() {
  await requireAdmin();
  const snap = await getBannerSnapshot();
  const published = snap.banners.filter((b) => b.status === "published");
  const checks = published.map((b) => redirectChecks.get(b.id)).filter(Boolean);
  const okChecks = checks.filter((c) => c!.ok).length;
  return (
    <>
      <header className="dp-page-title">
        <div>
          <span className="dp-kicker">BANNERS & CAMPAIGNS</span>
          <h1>באנרים וקמפיינים</h1>
          <p className="dp-muted">
            מקורות: באנרים רשמיים שיובאו ידנית מ־AliExpress Portals, וקמפיינים מ־<code>aliexpress.affiliate.featuredpromo.get</code>. לכל באנר
            נוצר קישור ב־<code>aliexpress.affiliate.link.generate</code>. באנר בלי קישור תקין ומזהה מעקב תואם לא מתפרסם.
          </p>
        </div>
      </header>
      <section className="dp-panel">
        <h2>מצב החיבור</h2>
        <ul>
          <li>Affiliate API: {snap.apiConfigured ? "מוגדר" : "לא מוגדר"}</li>
          <li>ALIEXPRESS_TRACKING_ID: {snap.trackingConfigured ? "מוגדר (" + snap.trackingIdMasked + ")" : "לא מוגדר. אף באנר לא יתפרסם"}</li>
          <li>קמפיינים שהוחזרו מ־featuredpromo.get: {snap.promosFound}{snap.promoFieldsSeen.length ? " · שדות שהתקבלו: " + snap.promoFieldsSeen.join(", ") : ""}</li>
          <li>רשימות קמפיין עם מוצרים במדגם לישראל: {snap.campaignProducts.filter((campaign) => campaign.productIds.length).length}</li>
          <li>באנרים מ־Portals בקובץ התצורה: {PORTAL_BANNERS.length}</li>
          <li>נבדק: {d(snap.checkedAt)} (מתרענן כל שעה)</li>
          {Object.entries(snap.errors).map(([code, n]) => (
            <li key={code}>שגיאת ספק <code dir="ltr">{code}</code> × {n}</li>
          ))}
          {(snap.errorDetails ?? []).map((d) => (
            <li key={d.code + d.message}>הודעת ספק (מסוננת) ל־<code dir="ltr">{d.code}</code>: <span dir="auto">{d.message ?? "לא הוחזרה הודעה"}</span></li>
          ))}
        </ul>
      </section>
      <section className="dp-panel">
        <h2>בדיקת קופונים דרך החיבור לחשבון</h2>
        <Suspense fallback={<p role="status">בודק קופונים עם AliExpress…</p>}><CouponProbe /></Suspense>
      </section>
      <section className="dp-panel">
        <h2>אבחון יצירת קישורים</h2>
        <p className="dp-muted">
          עד 5 קריאות ל־<code>aliexpress.affiliate.link.generate</code>, ובכל אחת משתנה דבר אחד בלבד מול בקשת בסיס. לא מוצגים מפתחות, מזהה
          המעקב או קישורים מלאים. בדיקה D (בלי tracking_id) נועדה לאבחון בלבד, והקישור שלה לא מתפרסם.
        </p>
        <ProbeButton />
      </section>
      <section className="dp-panel">
        <h2>אימות קישורים וייחוס</h2>
        <p>
          הפניות תקינות: {okChecks} מתוך {checks.length} שנבדקו ({published.length} באנרים מפורסמים). היעד: לפחות 3 הפניות תקינות.
        </p>
        <p>
          ייחוס עמלות: {ATTRIBUTION.confirmed ? `אומת ב־${ATTRIBUTION.checkedAt} (${ATTRIBUTION.how})` : "טרם אומת"}. אימות הייחוס
          נעשה רק בדוחות AliExpress Portals: קליקים או הזמנות שמופיעים תחת מזהה המעקב. הפניה תקינה אינה הוכחה לייחוס.
        </p>
        <VerifyButton disabled={!published.length} />
      </section>
      <section className="dp-panel">
        <h2>כל הבאנרים</h2>
        {snap.banners.length === 0 ? (
          <p className="dp-muted">לא נמצאו באנרים או קמפיינים. בדף הבית מוצגים שערי קטגוריות במקומם.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="dp-table">
              <thead>
                <tr><th>כותרת</th><th>מקור</th><th>סטטוס</th><th>תקופה</th><th>קישור</th><th>הפניה</th></tr>
              </thead>
              <tbody>
                {snap.banners.map((b) => {
                  const c = redirectChecks.get(b.id);
                  return (
                    <tr key={b.id}>
                      <td dir="auto">{b.title}{b.productCount !== null ? ` (${b.productCount} מוצרים)` : ""}</td>
                      <td>{SOURCE[b.source]}</td>
                      <td>{STATUS[b.status]}{b.trackingSource === "default" ? " · קישור מאומת עם Tracking ID: default (ייחוס עמלה טרם אומת)" : ""}{b.reason ? " · " + b.reason : ""}</td>
                      <td>{d(b.startsAt)} – {d(b.endsAt)}</td>
                      <td dir="ltr" style={{ wordBreak: "break-all" }}>{maskLink(b.link) ?? "—"}</td>
                      <td>{c ? (c.ok ? "תקין" : "לא תקין") + " · " + c.note + " · " + c.hops.map((h) => h.status + " " + h.host).join(" → ") : "לא נבדק"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
