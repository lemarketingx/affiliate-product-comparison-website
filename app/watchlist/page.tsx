import type { Metadata } from "next";
import { PublicShell } from "../public-shell";
import { WatchList } from "./watch-list";

export const metadata: Metadata = {
  title: "מעקב מחירים | DealPilot",
  robots: { index: false, follow: true },
};

export default function WatchlistPage() {
  return <PublicShell>
    <main id="main" className="fp-wrap fp-section">
      <h1>מעקב המחירים שלי</h1>
      <p className="fp-lead">בחרו יעד מחיר בדף המוצר ובדקו כאן אם הגעתם אליו. הרשימה נשמרת בדפדפן הזה ומתרעננת אוטומטית כשהעמוד פתוח.</p>
      <WatchList />
      <p className="fp-fine">לקבלת עדכון גם כשהאתר סגור, העתיקו את קישור ה־RSS לקורא העדכונים שלכם. המחיר מתייחס לגרסה שנבדקה, לפני משלוח והבדלים בקופה.</p>
    </main>
  </PublicShell>;
}
