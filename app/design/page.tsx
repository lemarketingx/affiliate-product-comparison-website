import type { Metadata } from "next";
import { PublicShell } from "../public-shell";
import "../start/start.css";
import "./design.css";

export const metadata: Metadata = { title: "מערכת העיצוב | מה שווה", robots: { index: false, follow: false } };

const colors = [
  ["--t-green-950", "דיו עמוק", "כותרות, כפתור ראשי"], ["--t-green-800", "אינדיגו", "קישורים, מצב ריחוף"], ["--t-indigo", "פוקוס", "טבעת פוקוס"],
  ["--t-ice", "קרח", "כרטיס מסביר"], ["--t-green-100", "ערפל", "משטחים שקטים"], ["--ds-good", "ירוק אימות", "רק מידע מאומת"],
  ["--ds-warn", "ענבר", "אזהרה, מידע חלקי"], ["--ds-bad", "אדום", "שגיאה, איחור"],
];

export default function Design() {
  return (
    <PublicShell>
      <main id="main" className="st-wrap dsx">
        <header className="st-hero"><p className="st-kicker">מערכת עיצוב · גרסה 1</p><h1>איך ״מה שווה״ נראה ומתנהג</h1>
          <p className="st-lead">עיקרון אחד: המספר והמצב האמיתי קודם, העיצוב אחריו. מה שלא ידוע מוצג כלא ידוע, ומה שלא מוכן לא מוצג כפעיל.</p></header>

        <section aria-labelledby="d-col"><h2 id="d-col">צבעים</h2>
          <ul className="dsx-swatches">{colors.map(([v, n, u]) => <li key={v}><span className="dsx-sw" style={{ background: `var(${v})` }} /><b>{n}</b><code dir="ltr">{v}</code><small>{u}</small></li>)}</ul></section>

        <section aria-labelledby="d-type"><h2 id="d-type">טיפוגרפיה (Heebo)</h2>
          <p className="dsx-t1">כותרת ראשית: קונים נכון</p><p className="dsx-t2">כותרת משנה לסעיף</p><p className="dsx-t3">גוף טקסט קריא, שורות עד 70 תווים, ניגודיות AA ומעלה.</p><p className="dsx-t4">הערת שוליים ותנאים</p></section>

        <section aria-labelledby="d-btn"><h2 id="d-btn">כפתורים ושדות</h2>
          <div className="dsx-row"><button className="ds-btn ds-btn--primary">פעולה ראשית</button><button className="ds-btn ds-btn--secondary">משנית</button><button className="ds-btn ds-btn--ghost">שקטה</button><button className="ds-btn ds-btn--primary" disabled>מושבתת</button></div>
          <div className="dsx-row"><label className="ds-field">תקציב בשקלים<input inputMode="numeric" placeholder="למשל 1,500" /></label>
            <label className="ds-field">שדה עם שגיאה<input aria-invalid="true" defaultValue="abc" /><small>הזינו מספר</small></label></div></section>

        <section aria-labelledby="d-price"><h2 id="d-price">מחיר ומצבי אימות</h2>
          <div className="dsx-row">
            <div className="ds-card ds-price"><small>מחיר מ־AliExpress · נבדק לפני 3 שעות</small><strong dir="ltr">₪129</strong></div>
            <div className="ds-card ds-price ds-price--none"><small>המחיר הישן מדי, לא מוצג כעדכני</small><strong>אין מחיר עדכני</strong></div></div>
          <div className="dsx-row"><span className="ds-chip ds-chip--good">מאומת: דגם ומק״ט</span><span className="ds-chip ds-chip--warn">לפי הצהרת המוכר</span><span className="ds-chip">לא ידוע</span><span className="ds-chip ds-chip--bad">באיחור</span></div></section>

        <section aria-labelledby="d-ver"><h2 id="d-ver">פסק דין</h2>
          <div className="dsx-row">
            <div className="ds-verdict ds-verdict--good"><b>קרוב לנמוך ביותר שמדדנו</b><p>מבוסס על 12 בדיקות ב־30 ימים.</p></div>
            <div className="ds-verdict ds-verdict--warn"><b>גבוה מהאופייני</b><p>אפשר להוסיף למעקב.</p></div>
            <div className="ds-verdict ds-verdict--none"><b>אין מספיק נתונים</b><p>לא קובעים כשאין על מה להישען.</p></div></div></section>

        <section aria-labelledby="d-st"><h2 id="d-st">מצבי ממשק</h2>
          <div className="dsx-row">
            <div className="ds-card dsx-grow" aria-busy="true"><div className="ds-skeleton" style={{ height: 20, width: "60%" }} /><div className="ds-skeleton" style={{ height: 14, marginTop: 10 }} /><div className="ds-skeleton" style={{ height: 14, marginTop: 8, width: "80%" }} /><small>טעינה</small></div>
            <div className="ds-state dsx-grow"><svg className="ds-illus" viewBox="0 0 96 96" aria-hidden="true"><rect x="14" y="30" width="68" height="46" rx="10" fill="var(--t-ice)" stroke="var(--t-green-950)" strokeWidth="3"/><path d="M30 30v-6a18 18 0 0136 0v6" fill="none" stroke="var(--t-green-950)" strokeWidth="3"/><circle cx="48" cy="53" r="6" fill="var(--t-green-950)"/></svg><b>עוד אין כאן כלום</b><span>מצב ריק עם צעד ראשון ברור.</span></div>
            <div className="ds-state ds-state--error dsx-grow" role="alert"><b>משהו השתבש</b><span>לא הצלחנו לטעון. נסו שוב בעוד רגע.</span></div></div></section>

        <section aria-labelledby="d-mo"><h2 id="d-mo">תנועה</h2>
          <ul className="dsx-list"><li>עקומה: <code dir="ltr">cubic-bezier(0.23, 1, 0.32, 1)</code></li><li>לחיצה: <code dir="ltr">scale(.97)</code> ב־140ms; כניסה: 220ms</li><li>רק transform ו־opacity; ריחוף רק במכשירים עם עכבר; <code dir="ltr">prefers-reduced-motion</code> מבטל תנועה</li></ul></section>
      </main>
    </PublicShell>
  );
}
