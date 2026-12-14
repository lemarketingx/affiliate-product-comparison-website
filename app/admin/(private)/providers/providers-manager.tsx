"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { kspTemplateCsv, KSP_MAX_FILE_BYTES, planKspImport, type ImportResult } from "../../../../lib/providers/ksp/import";

type Row = {
  id: string; name: string; brand: string | null; model: string | null; status: "draft" | "published" | "disabled";
  price: number | null; listPrice: number | null; priceStatus: "current" | "listed" | "none"; verifiedAt: string;
  commission: number | null; commissionPercent: number | null; url: string; hasImage: boolean;
};
type Log = { id: number; at: string; action: string; count: number; detail: string };
type Mode = "offers" | "prices" | "report";
type Saved = { items: Record<string, unknown>[]; errors: ImportResult["errors"]; warnings: ImportResult["warnings"]; duplicates: string[]; rowsRead: number;
  saved?: { inserted?: number; updated?: number; not_found?: string[] } };
const MODES: Record<Mode, { label: string; help: string; placeholder: string }> = {
  offers: { label: "מוצרים חדשים או עדכון פרטים", help: "השורה הראשונה היא כותרות. נתמכות כותרות בעברית ובאנגלית: שם, מותג, דגם, מק״ט, UIN, קטגוריה, מחיר, מחיר מבצע, אחוז עמלה, עמלה, קישור שותפים, תמונה, תיאור. מוצר קיים מתעדכן; שדה ריק לא מוחק ערך.",
    placeholder: "uin\tname\tprice\tsale_price\turl\n511966\tXiaomi Robot Vacuum 6 Max\t\t\thttps://ksp.co.il/appkey/22461/item/511966" },
  prices: { label: "עדכון מחירים מרוכז", help: "רק UIN ומחיר (ומחיר מבצע אם יש). מעדכן מוצרים קיימים בלבד, בלי להזין אותם מחדש. UIN שלא קיים מדווח ולא נוצר.",
    placeholder: "uin\tprice\tsale_price\n511966\t4999\t4679\n403356\t58" },
  report: { label: "דוח הזמנות ועמלות (KSP)", help: "ייצוא או העתקה של דוח ההזמנות הרשמי מממשק השותפים. עמודות: מספר הזמנה, תאריך, סטטוס (ממתין / שולם / בוטל), עמלה, סכום, פרמטר, פריט. הזמנה קיימת מתעדכנת לפי מספרה.",
    placeholder: "מספר הזמנה\tתאריך\tסטטוס\tעמלה\tסכום\n123456\t01/12/2026 14:20\tממתין\t45.30\t2479" },
};

const STATUS: Record<Row["status"], string> = { draft: "טיוטה", published: "פעיל", disabled: "מושבת" };
const PRICE: Record<Row["priceStatus"], string> = { current: "נבדק ב־24 ש׳", listed: "מוצג · לא נבדק לאחרונה", none: "אין מחיר" };
const ils = (n: number | null) => (n === null ? "—" : "₪" + n.toLocaleString("he-IL", { maximumFractionDigits: 2 }));

async function post(body: unknown) {
  const r = await fetch("/api/admin/providers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof data.code === "string" ? data.code : "ACTION_FAILED");
  return data;
}

export default function ProvidersManager({ offers, log, enabled }: { offers: Row[]; log: Log[]; enabled: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("offers");
  const [text, setText] = useState("");
  const [format, setFormat] = useState<"paste" | "csv" | "json">("paste");
  const [verifiedNow, setVerifiedNow] = useState(false);
  const [result, setResult] = useState<Saved | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number; failedAt: number | null; rows: number } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [uinList, setUinList] = useState("");
  const listIds = [...new Set((uinList.match(/\d{4,12}/g) ?? []))].slice(0, 500);
  const [single, setSingle] = useState({ uin: "", name: "", brand: "", model: "", category: "", price: "", sale_price: "", url: "", description: "" });

  // Offers and price updates run in chunks of up to 500 rows (a file may hold 5,000). Each chunk is validated by the same parser as a
  // single import; a failed chunk stops the run and the same button resumes from that chunk (writes are upserts, so a retry is safe).
  async function run(step: "preview" | "import", input = text, fmt: string = format, m: Mode = mode, from = 0) {
    setBusy(true); setMessage("");
    const prefix = m === "offers" ? "" : m === "prices" ? "prices_" : "report_";
    try {
      if (m === "report") {
        const data = (await post({ action: "report_" + step, text: input, format: fmt, verifiedNow })) as Saved;
        setResult(data);
        if (step === "import") { const s = data.saved ?? {}; setMessage(`נשמרו ${s.inserted ?? 0} הזמנות חדשות ו־${s.updated ?? 0} עדכונים. ${data.errors.length} שורות נפסלו.`); router.refresh(); }
        return;
      }
      const plan = planKspImport(input);
      if (plan.error) { setMessage(plan.error); return; }
      const acc: Saved = from > 0 && result ? { ...result, items: [...result.items], errors: [...result.errors], warnings: [...result.warnings], duplicates: [...result.duplicates], saved: { ...result.saved } } : { items: [], errors: [], warnings: [], duplicates: [...plan.duplicates], rowsRead: 0, saved: { inserted: 0, updated: 0, not_found: [] } };
      for (let i = from; i < plan.chunks.length; i++) {
        setProgress({ done: i, total: plan.chunks.length, failedAt: null, rows: plan.rowsPlanned });
        let data: Saved | null = null;
        for (let attempt = 0; attempt < 2 && !data; attempt++) {
          try { data = (await post({ action: prefix + step, text: plan.chunks[i], format: "json", verifiedNow })) as Saved; }
          catch (e) { if (attempt === 1) { setProgress({ done: i, total: plan.chunks.length, failedAt: i, rows: plan.rowsPlanned }); setResult(acc); throw e; } }
        }
        if (!data) break;
        acc.items.push(...data.items); acc.errors.push(...data.errors); acc.warnings.push(...data.warnings); acc.rowsRead += data.rowsRead;
        if (step === "import" && data.saved) {
          acc.saved = { inserted: (acc.saved?.inserted ?? 0) + (data.saved.inserted ?? 0), updated: (acc.saved?.updated ?? 0) + (data.saved.updated ?? 0),
            not_found: [...(acc.saved?.not_found ?? []), ...(data.saved.not_found ?? [])] };
        }
      }
      setProgress({ done: plan.chunks.length, total: plan.chunks.length, failedAt: null, rows: plan.rowsPlanned });
      setResult({ ...acc });
      if (step === "import") {
        const s = acc.saved ?? {};
        const dup = plan.duplicates.length ? ` ${plan.duplicates.length} UIN כפולים בקובץ דולגו.` : "";
        setMessage(m === "prices"
          ? `סיכום: עודכנו מחירים ל־${s.updated ?? 0} מוצרים, ${s.not_found?.length ?? 0} לא נמצאו, ${acc.errors.length} שורות נפסלו.${dup}`
          : `סיכום: נשמרו ${s.inserted ?? 0} חדשים ו־${s.updated ?? 0} עדכונים (חדשים נשמרים כטיוטה), ${acc.errors.length} שורות נפסלו, ${acc.warnings.length} אזהרות.${dup}`);
        router.refresh();
      }
    } catch (e) {
      setMessage("הפעולה נכשלה: " + (e instanceof Error ? e.message : "שגיאה") + ". ניתן להמשיך מהמקטע שנכשל; מה שנשמר עד כה נשמר.");
    } finally {
      setBusy(false);
    }
  }

  function errorsCsv() {
    if (!result) return;
    const lines = ["row,field,message", ...result.errors.map((e) => [e.row, e.field, e.message].map((c) => '"' + String(c).replace(/"/g, '""').replace(/^[=+\-@]/, "'$&") + '"').join(","))];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" }));
    a.download = "ksp-import-errors.csv"; a.click(); URL.revokeObjectURL(a.href);
  }

  async function status(next: Row["status"], ids: string[] = selected) {
    if (!ids.length) return;
    setBusy(true); setMessage("");
    try {
      const r = await post({ action: "status", ids, status: next });
      const skipped = r.requested - r.changed;
      setMessage(`עודכנו ${r.changed} מוצרים.` + (next === "published" && skipped ? ` ${skipped} לא פורסמו: אין מחיר מאומת בתוקף. עדכנו מחיר וסמנו "בדקתי עכשיו".` : ""));
      setSelected([]);
      router.refresh();
    } catch (e) {
      setMessage("העדכון נכשל: " + (e instanceof Error ? e.message : "שגיאה"));
    } finally {
      setBusy(false);
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (/\.xlsx?$/i.test(file.name)) {
      setMessage("קובץ Excel: סמנו את הטבלה ב־Excel, העתיקו (Ctrl+C) והדביקו בתיבה. ניתוח xlsx ישיר לא נתמך כדי לא להוסיף ספרייה חיצונית.");
      return;
    }
    if (file.size > KSP_MAX_FILE_BYTES) {
      setMessage("הקובץ גדול מ־8MB. פצלו אותו.");
      return;
    }
    setText(await file.text());
    setFormat(/\.json$/i.test(file.name) ? "json" : "csv");
    setResult(null);
  }

  function downloadTemplate() {
    const blob = new Blob(["﻿" + kspTemplateCsv()], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "tachles-ksp-import-template.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function singleToJson() {
    const s = single;
    return JSON.stringify([{ uin: s.uin.trim(), name: s.name, brand: s.brand, model: s.model, category: s.category, price: s.price, sale_price: s.sale_price, url: s.url.trim(), description: s.description }]);
  }

  const all = offers.length > 0 && selected.length === offers.length;
  return (
    <>
      <section className="dp-panel" aria-labelledby="ksp-import">
        <h2 id="ksp-import">ייבוא מ־KSP</h2>
        <div role="radiogroup" aria-label="סוג ייבוא" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
          {(Object.keys(MODES) as Mode[]).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} className={"btn " + (mode === m ? "btn-primary" : "btn-light")} onClick={() => { setMode(m); setResult(null); setMessage(""); }}>{MODES[m].label}</button>
          ))}
        </div>
        <p>העתיקו את הטבלה מממשק השותפים של KSP (או מ־Excel) והדביקו כאן, או העלו CSV או JSON. קובץ עד 5,000 שורות נחתך אוטומטית למקטעים של עד 500 שורות, עם התקדמות ואפשרות להמשיך אחרי תקלה. {MODES[mode].help}</p>
        <div className="dp-row" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 10 }}>
          <label>מקור:{" "}
            <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
              <option value="paste">הדבקה מהממשק</option><option value="csv">CSV</option><option value="json">JSON</option>
            </select>
          </label>
          <label>קובץ: <input type="file" accept=".csv,.tsv,.txt,.json,.xlsx,.xls" onChange={(e) => onFile(e.target.files?.[0])} /></label>
          <button type="button" className="btn btn-light" onClick={downloadTemplate}>הורדת תבנית CSV</button>
        </div>
        <textarea aria-label="נתוני ייבוא" value={text} onChange={(e) => { setText(e.target.value); setResult(null); }} rows={8} dir="auto" style={{ width: "100%", fontFamily: "monospace", fontSize: 13 }} placeholder={MODES[mode].placeholder} />
        {mode !== "report" && <label className="checkbox-field" style={{ display: "block", margin: "8px 0" }}>
          <input type="checkbox" checked={verifiedNow} onChange={(e) => setVerifiedNow(e.target.checked)} /> בדקתי עכשיו את המחירים באתר KSP והם נכונים לרגע זה (יסומנו כמאומתים)
        </label>}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-light" disabled={busy || !text.trim()} onClick={() => run("preview")}>תצוגה מקדימה</button>
          <button type="button" className="btn btn-primary" disabled={busy || !enabled || !result || result.items.length === 0} onClick={() => run("import")}>שמירה ({result?.items.length ?? 0})</button>
        </div>
        {progress && <p role="status" aria-live="polite">{progress.failedAt === null ? `מקטע ${Math.min(progress.done + (progress.done < progress.total ? 1 : 0), progress.total)} מתוך ${progress.total}` : `נעצר במקטע ${progress.failedAt + 1} מתוך ${progress.total}`} · {progress.rows} שורות לעיבוד
          {progress.failedAt !== null && <> <button type="button" className="btn btn-light" disabled={busy} onClick={() => run("import", text, format, mode, progress.failedAt ?? 0)}>המשך מהמקטע שנכשל</button></>}</p>}
        {message && <p role="status">{message}</p>}
        {result && (
          <div>
            {result.errors.length > 0 && <button type="button" className="btn btn-light" onClick={errorsCsv}>הורדת דוח שגיאות (CSV)</button>}
            <p>נקראו {result.rowsRead} שורות · תקינות {result.items.length} · נפסלו {result.errors.length} · כפולות {result.duplicates.length} · אזהרות {result.warnings.length}</p>
            {result.errors.length > 0 && <details open><summary>שגיאות</summary><ul>{result.errors.slice(0, 100).map((e, i) => <li key={i}>שורה {e.row} · {e.field}: {e.message}</li>)}</ul></details>}
            {result.warnings.length > 0 && <details><summary>אזהרות</summary><ul>{result.warnings.slice(0, 100).map((e, i) => <li key={i}>שורה {e.row} · {e.field}: {e.message}</li>)}</ul></details>}
            {result.items.length > 0 && mode !== "offers" && (
              <div className="dp-table-wrap"><table className="dp-table"><thead><tr>{Object.keys(result.items[0]).map((k) => <th key={k} dir="ltr">{k}</th>)}</tr></thead>
                <tbody>{result.items.slice(0, 100).map((it, i) => <tr key={i}>{Object.values(it).map((v, j) => <td key={j} dir="auto">{v === null ? "—" : String(v)}</td>)}</tr>)}</tbody></table></div>
            )}
            {result.items.length > 0 && mode === "offers" && (
              <div className="dp-table-wrap"><table className="dp-table"><thead><tr><th>UIN</th><th>שם</th><th>מותג</th><th>מחיר</th><th>מחיר קודם</th><th>עמלה משוערת</th><th>תמונה</th><th>מאומת</th></tr></thead>
                <tbody>{(result.items as unknown as ImportResult["items"]).slice(0, 100).map((it) => <tr key={it.external_id}><td dir="ltr">{it.external_id}</td><td dir="auto">{it.name}</td><td>{it.brand ?? "—"}</td><td>{ils(it.price)}</td><td>{ils(it.list_price)}</td><td>{ils(it.commission_amount)}</td><td>{it.image_url ? "כן" : "—"}</td><td>{it.verified_at ? "כן" : "לא"}</td></tr>)}</tbody></table></div>
            )}
          </div>
        )}
      </section>

      <section className="dp-panel" aria-labelledby="ksp-single">
        <h2 id="ksp-single">הוספת מוצר בודד</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 }}>
          {([["uin", "UIN"], ["name", "שם מוצר"], ["brand", "מותג"], ["model", "דגם"], ["category", "קטגוריה"], ["price", "מחיר רגיל"], ["sale_price", "מחיר מבצע"], ["url", "קישור שותפים"], ["description", "תיאור"]] as const).map(([k, label]) => (
            <label key={k} className="form-field">{label}<input dir={k === "url" || k === "uin" ? "ltr" : "auto"} value={single[k]} onChange={(e) => setSingle({ ...single, [k]: e.target.value })} /></label>
          ))}
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-light" disabled={busy} onClick={() => run("preview", singleToJson(), "manual", "offers")}>בדיקה</button>
          <button type="button" className="btn btn-primary" disabled={busy || !enabled} onClick={() => run("import", singleToJson(), "manual", "offers")}>שמירה כטיוטה</button>
        </div>
      </section>

      <section className="dp-panel" aria-labelledby="ksp-by-uin">
        <h2 id="ksp-by-uin">פרסום או השבתה לפי רשימת UIN</h2>
        <p>לקטלוג גדול: הדביקו מספרי UIN (בשורות, בפסיקים או ברווחים) ובצעו פעולה על כולם. פרסום יצליח רק למוצרים עם מחיר שאומת ב־72 השעות האחרונות; לאמת מחיר עושים ב&quot;עדכון מחירים מרוכז&quot; עם הסימון &quot;בדקתי עכשיו&quot;.</p>
        <textarea aria-label="רשימת UIN" value={uinList} onChange={(e) => setUinList(e.target.value)} rows={4} dir="ltr" style={{ width: "100%", fontFamily: "monospace", fontSize: 13 }} placeholder={"511966\n446797\n360171"} />
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8, alignItems: "center" }}>
          <button type="button" className="btn btn-primary" disabled={busy || !enabled || !listIds.length} onClick={() => status("published", listIds)}>פרסום ({listIds.length})</button>
          <button type="button" className="btn btn-light" disabled={busy || !enabled || !listIds.length} onClick={() => status("disabled", listIds)}>השבתה</button>
          <button type="button" className="btn btn-light" disabled={busy || !enabled || !listIds.length} onClick={() => status("draft", listIds)}>החזרה לטיוטה</button>
        </div>
      </section>

      <section className="dp-panel" aria-labelledby="ksp-offers">
        <h2 id="ksp-offers">מוצרי KSP {offers.length >= 1000 ? "(1,000 העדכניים ביותר)" : `(${offers.length})`}</h2>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
          <button type="button" className="btn btn-primary" disabled={busy || !selected.length} onClick={() => status("published")}>פרסום ({selected.length})</button>
          <button type="button" className="btn btn-light" disabled={busy || !selected.length} onClick={() => status("disabled")}>השבתה</button>
          <button type="button" className="btn btn-light" disabled={busy || !selected.length} onClick={() => status("draft")}>החזרה לטיוטה</button>
        </div>
        <p className="dp-muted">עדכון מחיר: ייבאו שוב את אותו UIN עם המחיר החדש וסמנו &quot;בדקתי עכשיו&quot;. שדה ריק לא מוחק ערך קיים.</p>
        {offers.length === 0 ? <p>אין עדיין מוצרים.</p> : (
          <div className="dp-table-wrap"><table className="dp-table">
            <thead><tr><th><input type="checkbox" aria-label="בחירת הכל" checked={all} onChange={(e) => setSelected(e.target.checked ? offers.map((o) => o.id) : [])} /></th><th>UIN</th><th>מוצר</th><th>סטטוס</th><th>מחיר</th><th>מחיר קודם</th><th>אימות מחיר</th><th>עמלה (מנהל)</th><th>קישור</th></tr></thead>
            <tbody>{offers.map((o) => (
              <tr key={o.id}>
                <td><input type="checkbox" aria-label={"בחירת " + o.name} checked={selected.includes(o.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, o.id] : selected.filter((x) => x !== o.id))} /></td>
                <td dir="ltr">{o.id}</td><td dir="auto">{o.name}{o.brand ? ` · ${o.brand}` : ""}{o.hasImage ? "" : " · ללא תמונה"}</td>
                <td>{STATUS[o.status]}</td><td>{ils(o.price)}</td><td>{ils(o.listPrice)}</td><td>{PRICE[o.priceStatus]} · {o.verifiedAt}</td>
                <td>{ils(o.commission)}{o.commissionPercent !== null ? ` (${o.commissionPercent}%)` : ""}</td>
                <td><a href={o.url} target="_blank" rel="noopener noreferrer nofollow sponsored">פתיחה ב־KSP</a></td>
              </tr>))}</tbody>
          </table></div>
        )}
      </section>

      <section className="dp-panel" aria-labelledby="ksp-log">
        <h2 id="ksp-log">יומן פעולות</h2>
        {log.length === 0 ? <p>אין פעולות עדיין.</p> : <ul>{log.map((l) => <li key={l.id}>{l.at} · {l.action} · {l.count} · <code dir="ltr" style={{ overflowWrap: "anywhere", wordBreak: "break-all" }}>{l.detail}</code></li>)}</ul>}
      </section>
    </>
  );
}
