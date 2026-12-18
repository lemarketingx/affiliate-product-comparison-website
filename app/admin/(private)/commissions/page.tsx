import { requireAdmin } from "../../../../lib/dealpilot/auth";
import { storeConfigured } from "../../../../lib/catalog-store/server";
import { commissionDashboard, commissionHistory } from "../../../../lib/commissions/server";
import { CommissionImport, type DashboardData, type HistoryRow } from "./import-ui";

export const dynamic = "force-dynamic";

export default async function CommissionsPage() {
  await requireAdmin();
  const ready = storeConfigured();
  let history: HistoryRow[] = []; let dash: DashboardData | null = null; let error = "";
  if (ready) {
    try { [history, dash] = (await Promise.all([commissionHistory(), commissionDashboard(90)])) as [HistoryRow[], DashboardData]; }
    catch { error = "טבלאות העמלות עדיין לא קיימות במסד הנתונים (המיגרציה לא הופעלה) או שהקריאה נכשלה."; }
  }
  return (
    <>
      <h1>ייבוא עמלות והכנסות</h1>
      <p className="dp-muted">הכנסה היא רק מה שמופיע בדוח שהספק עצמו הפיק. קליקים אינם הזמנות והזמנות אינן עמלות ששולמו.</p>
      {!ready && <p className="dp-notice" role="status">מסד הנתונים לא מוגדר בסביבה הזו, לכן הייבוא כבוי.</p>}
      {error && <p className="dp-notice" role="alert">{error}</p>}
      <CommissionImport ready={ready && !error} history={history} dash={dash} />
    </>
  );
}
