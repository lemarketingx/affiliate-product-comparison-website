"use client";

import { useRef, useState } from "react";
import { readSettlementCsv, SETTLEMENT_FILE_LIMIT, summarizeSettlements, type SettlementColumns } from "../../../../lib/aliexpress/settlement-csv";

const fields = [
  ["reference", "מזהה שורת הזמנה או תנועה ייחודי"],
  ["status", "סטטוס התחשבנות"],
  ["amount", "סכום עמלה סופי ביחידות מטבע"],
  ["currency", "מטבע ההתחשבנות"],
] as const;

export function SettlementImport() {
  const revision = useRef(0);
  const [file, setFile] = useState<ReturnType<typeof readSettlementCsv> | null>(null);
  const [columns, setColumns] = useState<Partial<SettlementColumns>>({});
  const [result, setResult] = useState<ReturnType<typeof summarizeSettlements> | null>(null);
  const [error, setError] = useState("");

  async function load(next: File | undefined) {
    const current = ++revision.current;
    setFile(null);
    setColumns({});
    setResult(null);
    setError("");
    if (!next) return;
    if (next.size > SETTLEMENT_FILE_LIMIT) {
      setError("בחרו קובץ CSV עד 2MB.");
      return;
    }
    try {
      const csv = readSettlementCsv(await next.text());
      if (revision.current === current) setFile(csv);
    } catch (cause) {
      if (revision.current === current) setError(cause instanceof Error ? cause.message : "קריאת הקובץ נכשלה.");
    }
  }

  return <section className="dp-panel">
    <h2>בדיקת דוח התחשבנות מ־AliExpress Portals</h2>
    <p>בחרו קובץ CSV של דוח סופי מהפורטל. מיפוי העמודות מאפשר להבדיל בין סכום עמלה סופי לבין עמלה משוערת. הקובץ מעובד בדפדפן ונשאר בו כל עוד העמוד פתוח.</p>
    <label className="dp-field">קובץ התחשבנות CSV<input type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" onChange={(event) => void load(event.target.files?.[0])} /></label>
    {file && <form onSubmit={(event) => {
      event.preventDefault();
      setResult(null);
      setError("");
      if (columns.amount !== undefined && /estimated|estimate|potential|משוער|משוערת|אומדן/i.test(file.headers[columns.amount])) {
        setError("בחרו עמודת סכום התחשבנות סופי. העמודה שנבחרה מסומנת כעמלה משוערת.");
        return;
      }
      try { setResult(summarizeSettlements(file.rows, columns as SettlementColumns)); }
      catch (cause) { setError(cause instanceof Error ? cause.message : "סיכום הדוח נכשל."); }
    }}>
      {fields.map(([key, label]) => <label className="dp-field" key={key}>{label}
        <select required value={columns[key] ?? ""} onChange={(event) => {
          const value = event.target.value;
          setColumns({ ...columns, [key]: value === "" ? undefined : Number(value) });
          setResult(null);
          setError("");
        }}>
          <option value="">בחרו עמודה</option>
          {file.headers.map((header, index) => <option value={index} key={index}>{index + 1} · {header || "ללא שם"}</option>)}
        </select>
      </label>)}
      <p className="dp-muted">החישוב כולל שורות בסטטוס Completed Settlement או Settled. סכום כמו 12.34 נקרא כ־12.34 יחידות מטבע.</p>
      <button type="submit" className="dp-btn">סיכום הדוח</button>
    </form>}
    {error && <p role="alert">{error}</p>}
    {result && <div aria-live="polite">
      <h3>עמלות שסומנו כהתחשבנות שהושלמה בקובץ</h3>
      {result.totals.length ? <ul>{result.totals.map(({ currency, amount }) => <li key={currency}><bdi>{amount} {currency}</bdi></li>)}</ul>
        : <p>אין בקובץ שורות התחשבנות שהושלמו עם סכום ומטבע תקינים.</p>}
      <p>{result.included} שורות נספרו · {result.duplicates} כפילויות · {result.conflicts} מזהים סותרים · {result.skipped + result.malformedReferences} שורות עם סטטוס אחר או נתון חסר</p>
      <p className="dp-muted">הסיכום מבוסס על הקובץ שנבחר. בדיקת הפקדה בפועל מתבצעת בפורטל ובחשבון הבנק.</p>
    </div>}
  </section>;
}
