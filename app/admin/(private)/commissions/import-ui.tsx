"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export type HistoryRow = { id: number; provider: string; file_name: string; file_kind: string; created_at: string; rows_total: number; rows_created: number; rows_updated: number; rows_unchanged: number; rows_rejected: number; rows_duplicate: number; errors: number };
export type DashboardData = {
  days: number;
  totals: { provider: string; original_currency: string; status: string; orders: number; amount: number; ils_amount: number; with_ils: number }[];
  monthly: { month: string; provider: string; original_currency: string; paid: number; pending: number; canceled: number }[];
  linked: { orders: number; with_product_id: number; with_clicks_before: number };
  by_engine: Record<string, number>; status_changes_30d: number; canceled_after_paid: number;
};
type Preview = {
  kind: string; header: string[]; mapping: Record<string, number>; rowCount: number; usdRows: number;
  counts: { valid: number; rejected: number; duplicatesInFile: number; existing: number; newRows: number; changed: number };
  preview: { issues: { line: number; code: string; message: string }[]; totals: Record<string, { pending: number; paid: number; canceled: number }> };
  sample: { order_id: string; status: string; commission: number | null; currency: string; ordered_at: string | null; known: boolean }[];
  changes: { order_id: string; from: string; to: string }[];
};
const FIELDS: [string, string, boolean][] = [["order_id", "מזהה הזמנה", true], ["status", "סטטוס", true], ["commission", "עמלה", false], ["order_amount", "סכום הזמנה", false], ["currency", "מטבע", false], ["ordered_at", "תאריך הזמנה", false], ["product_id", "מזהה מוצר", false], ["tracking_param", "פרמטר מעקב", false], ["item_name", "שם פריט", false]];
const ENGINE: Record<string, string> = { fit: "TACHLES FIT", check: "CHECK", project: "פרויקט", catalog: "קטלוג", unlinked: "לא משויך" };
const STATUS: Record<string, string> = { paid: "שולם", pending: "ממתין", canceled: "בוטל" };
const money = (n: number, c: string) => new Intl.NumberFormat("he-IL", { style: "currency", currency: c }).format(n);
const day = (iso: string) => new Intl.DateTimeFormat("he-IL", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" }).format(new Date(iso));

export function CommissionImport({ ready, history, dash }: { ready: boolean; history: HistoryRow[]; dash: DashboardData | null }) {
  const router = useRouter();
  const [provider, setProvider] = useState("ksp");
  const [file, setFile] = useState<File | null>(null);
  const [mapping, setMapping] = useState<Record<string, number>>({});
  const [currency, setCurrency] = useState("");
  const [rate, setRate] = useState(""); const [source, setSource] = useState(""); const [fxDate, setFxDate] = useState("");
  const [pv, setPv] = useState<Preview | null>(null);
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);

  function form(action: string, withMapping: boolean) {
    const f = new FormData();
    f.set("action", action); f.set("provider", provider); if (file) f.set("file", file);
    if (withMapping) f.set("mapping", JSON.stringify(mapping));
    if (currency) f.set("currency", currency);
    if (rate && source && fxDate) f.set("fx", JSON.stringify({ rate: Number(rate), source, date: fxDate }));
    return f;
  }
  async function call(f: FormData) {
    const res = await fetch("/api/admin/commissions", { method: "POST", body: f });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  }
  async function preview(withMapping: boolean) {
    if (!file) return setMsg("בחרו קובץ CSV או Excel (xlsx).");
    setBusy(true); setMsg("");
    const { ok, data } = await call(form("preview", withMapping)).catch(() => ({ ok: false, data: { code: "NETWORK" } }));
    setBusy(false);
    if (!ok) { setPv(null); return setMsg("התצוגה המקדימה נכשלה: " + (data.code ?? "UNKNOWN")); }
    setPv(data as Preview); setMapping((data as Preview).mapping);
  }
  async function save() {
    setBusy(true); setMsg("");
    const { ok, data } = await call(form("import", true)).catch(() => ({ ok: false, data: { code: "NETWORK" } }));
    setBusy(false);
    if (!ok) return setMsg("הייבוא נכשל: " + (data.code ?? "UNKNOWN"));
    const r = data.result as { created: number; updated: number; unchanged: number };
    setMsg(`נשמר: ${r.created} חדשות, ${r.updated} עודכנו, ${r.unchanged} ללא שינוי.`); setPv(null); setFile(null); router.refresh();
  }
  async function errorReport(id: number) {
    const f = new FormData(); f.set("action", "errors"); f.set("id", String(id));
    const { ok, data } = await call(f);
    if (!ok) return setMsg("הורדת הדוח נכשלה.");
    const rows = (data.errors as { line: number; code: string; message: string }[]).map((e) => [e.line, e.code, `"${e.message.replace(/"/g, '""')}"`].join(","));
    const url = URL.createObjectURL(new Blob(["﻿line,code,message\n" + rows.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = `import-${id}-errors.csv`; a.click(); URL.revokeObjectURL(url);
  }
  const needsFx = (pv?.usdRows ?? 0) > 0;
  const fxOk = !!(rate && source.trim().length >= 3 && fxDate);
  const canSave = !!pv && pv.counts.valid > 0 && !busy && ready;

  return (
    <div className="dp-stack">
      <section aria-labelledby="imp-h">
        <h2 id="imp-h">1. העלאת דוח</h2>
        <div className="dp-row">
          <label>ספק <select value={provider} onChange={(e) => { setProvider(e.target.value); setPv(null); }}><option value="ksp">KSP (שקלים)</option><option value="aliexpress">AliExpress (בדרך כלל דולר)</option></select></label>
          <label>קובץ (CSV / xlsx, עד 5MB) <input type="file" accept=".csv,.tsv,.txt,.xlsx" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPv(null); setMapping({}); }} /></label>
          <label>מטבע ברירת מחדל <select value={currency} onChange={(e) => setCurrency(e.target.value)}><option value="">לפי הספק</option><option value="ILS">ILS</option><option value="USD">USD</option></select></label>
          <button type="button" className="dp-btn" disabled={!file || busy || !ready} onClick={() => preview(false)}>תצוגה מקדימה</button>
        </div>
        {!ready && <p className="dp-muted">הייבוא פעיל רק כשמסד הנתונים מוגדר והמיגרציה הופעלה.</p>}
        <p className="dp-muted" role="status">{busy ? "מעבד…" : msg}</p>
      </section>

      {pv && (
        <section aria-labelledby="map-h">
          <h2 id="map-h">2. מיפוי עמודות</h2>
          <p className="dp-muted">זוהו {pv.rowCount} שורות ({pv.kind === "xlsx" ? "Excel" : "CSV"}). בדקו שכל שדה מופה לעמודה הנכונה.</p>
          <div className="dp-row">
            {FIELDS.map(([key, label, required]) => (
              <label key={key}>{label}{required ? " *" : ""}
                <select value={mapping[key] ?? -1} onChange={(e) => setMapping((m) => { const n = { ...m }; if (Number(e.target.value) < 0) delete n[key]; else n[key] = Number(e.target.value); return n; })}>
                  <option value={-1}>— לא מופה —</option>
                  {pv.header.map((h, i) => <option key={i} value={i}>{h || `עמודה ${i + 1}`}</option>)}
                </select>
              </label>
            ))}
          </div>
          <button type="button" className="dp-btn" disabled={busy} onClick={() => preview(true)}>רענון התצוגה לפי המיפוי</button>

          <h2>3. אימות ותצוגה מקדימה</h2>
          <ul>
            <li>שורות תקינות: <b>{pv.counts.valid}</b> (חדשות {pv.counts.newRows}, קיימות {pv.counts.existing}, עם שינוי {pv.counts.changed})</li>
            <li>שורות שנדחו: <b>{pv.counts.rejected}</b> · כפילויות בתוך הקובץ: <b>{pv.counts.duplicatesInFile}</b> (נשמרת השורה האחרונה)</li>
            {Object.entries(pv.preview.totals).map(([cur, t]) => <li key={cur}>סכומי עמלה ב־{cur}: שולם {money(t.paid, cur)} · ממתין {money(t.pending, cur)} · בוטל {money(t.canceled, cur)}</li>)}
          </ul>
          {pv.changes.length > 0 && <p>שינויי סטטוס מול מה ששמור: {pv.changes.map((c) => `${c.order_id}: ${STATUS[c.from] ?? c.from} ← ${STATUS[c.to] ?? c.to}`).join(" · ")}</p>}
          {needsFx && (
            <fieldset>
              <legend>שורות בדולר ({pv.usdRows}): המרה לשקלים רק לפי שער מאומת</legend>
              <p className="dp-muted">בלי שער, מקור ותאריך הסכום נשמר בדולר בלבד ולא נכנס לסיכום השקלים. לא מנחשים שער.</p>
              <div className="dp-row">
                <label>שער (₪ לדולר) <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} /></label>
                <label>מקור השער <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="למשל: בנק ישראל, שער יציג" /></label>
                <label>תאריך השער <input type="date" value={fxDate} onChange={(e) => setFxDate(e.target.value)} /></label>
              </div>
              {!fxOk && (rate || source || fxDate) && <p className="dp-muted" role="status">חסרים פרטי שער: ההמרה לא תיכנס.</p>}
            </fieldset>
          )}
          <div className="dp-table-wrap"><table className="dp-table"><thead><tr><th>הזמנה</th><th>סטטוס</th><th>עמלה</th><th>תאריך</th><th>במסד</th></tr></thead>
            <tbody>{pv.sample.map((r) => <tr key={r.order_id}><td dir="ltr">{r.order_id}</td><td>{STATUS[r.status]}</td><td>{r.commission === null ? "—" : money(r.commission, r.currency)}</td><td>{r.ordered_at ? day(r.ordered_at) : "—"}</td><td>{r.known ? "עדכון" : "חדש"}</td></tr>)}</tbody></table></div>
          {pv.preview.issues.length > 0 && <details><summary>{pv.preview.issues.length} הערות ושגיאות</summary><ul>{pv.preview.issues.slice(0, 50).map((i, k) => <li key={k}>שורה {i.line}: {i.message}</li>)}</ul></details>}
          <button type="button" className="dp-btn" disabled={!canSave} onClick={save}>אישור ושמירה ({pv.counts.valid} שורות)</button>
        </section>
      )}

      <section aria-labelledby="hist-h">
        <h2 id="hist-h">היסטוריית ייבוא</h2>
        {history.length === 0 ? <p className="dp-muted">עוד לא יובא דוח.</p> : (
          <div className="dp-table-wrap"><table className="dp-table"><thead><tr><th>מתי</th><th>ספק</th><th>קובץ</th><th>שורות</th><th>חדשות / עודכנו / זהות</th><th>נדחו</th><th></th></tr></thead>
            <tbody>{history.map((h) => <tr key={h.id}><td>{day(h.created_at)}</td><td>{h.provider}</td><td dir="ltr">{h.file_name}</td><td>{h.rows_total}</td><td>{h.rows_created} / {h.rows_updated} / {h.rows_unchanged}</td><td>{h.rows_rejected}</td>
              <td>{h.errors > 0 && <button type="button" className="dp-btn" onClick={() => errorReport(h.id)}>דוח שגיאות (CSV)</button>}</td></tr>)}</tbody></table></div>
        )}
      </section>

      <section aria-labelledby="dash-h">
        <h2 id="dash-h">דשבורד הכנסות ({dash?.days ?? 90} ימים)</h2>
        {!dash || dash.totals.length === 0 ? <p className="dp-muted">אין עדיין עמלות מיובאות, ולכן אין הכנסה להציג. אין הכנסה מוערכת או מומצאת.</p> : (
          <>
            <div className="dp-table-wrap"><table className="dp-table"><thead><tr><th>ספק</th><th>מטבע מקורי</th><th>סטטוס</th><th>הזמנות</th><th>עמלה במטבע המקורי</th><th>שווה בשקלים (לפי שער מאומת)</th></tr></thead>
              <tbody>{dash.totals.map((t, i) => <tr key={i}><td>{t.provider}</td><td>{t.original_currency}</td><td>{STATUS[t.status]}</td><td>{t.orders}</td><td>{money(t.amount, t.original_currency)}</td>
                <td>{t.original_currency === "ILS" ? money(t.ils_amount, "ILS") : t.with_ils > 0 ? `${money(t.ils_amount, "ILS")} (${t.with_ils}/${t.orders} שורות עם שער)` : "אין שער מאומת"}</td></tr>)}</tbody></table></div>
            <p>שיוך לקליקים: מתוך {dash.linked.orders} הזמנות, {dash.linked.with_product_id} עם מזהה מוצר ו־{dash.linked.with_clicks_before} עם קליק על אותו מוצר ב־30 הימים שלפני ההזמנה. זה רמז, לא הוכחה לשיוך.</p>
            <p>לפי מנוע (הקליק האחרון לפני ההזמנה): {Object.entries(dash.by_engine).map(([k, n]) => `${ENGINE[k] ?? k}: ${n}`).join(" · ") || "—"}</p>
            <p>שינויי סטטוס ב־30 ימים: {dash.status_changes_30d} · בוטלו אחרי ששולמו: {dash.canceled_after_paid}</p>
          </>
        )}
      </section>
    </div>
  );
}
