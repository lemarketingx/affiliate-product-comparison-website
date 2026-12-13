import { requireAdmin } from "../../../../lib/dealpilot/auth";
import { specList, specStats } from "../../../../lib/tachles/server";
import { SPEC_SCHEMAS } from "../../../../lib/tachles/specs";
import { findConflicts, missingFields } from "../../../../lib/tachles/spec-audit";
import { DecideSpec, NewSpec } from "./actions";

export const dynamic = "force-dynamic";
const STATUS = { unverified: "ממתין לאימות", verified: "מאומת", disputed: "במחלוקת", rejected: "נפסל" } as const;
const cat = (c: string) => SPEC_SCHEMAS.find((s) => s.category === c)?.label ?? c;

export default async function SpecsAdmin() {
  await requireAdmin();
  const [list, stats] = await Promise.all([specList(undefined, undefined, 300), specStats()]);
  if (!list.available) {
    return (<>
      <header className="dp-page-title"><h1>מפרטים טכניים</h1></header>
      <p role="status" className="dp-muted">
        שכבת המפרטים עדיין לא זמינה בסביבה הזו ({list.reason === "not_configured" ? "אין חיבור למסד נתונים" : list.reason === "migration_missing" ? "המיגרציה 20261213120000 טרם הוחלה, והיא ממתינה לאישור" : "שגיאת מסד נתונים"}).
        עד אז אפשר להכין מפרטים בבדיקות בלבד. שום מפרט לא מוצג לציבור כמאומת.
      </p></>);
  }
  const rows = list.data;
  const conflicts = findConflicts(rows);
  const queue = rows.filter((r) => r.status === "unverified" || r.status === "disputed");
  const counts = new Map<string, number>(); for (const s of stats.available ? stats.data : []) counts.set(s.status, (counts.get(s.status) ?? 0) + Number(s.n));
  return (
    <>
      <header className="dp-page-title"><div><h1>מפרטים טכניים</h1>
        <p className="dp-muted">מפרט מוצג כמאומת רק עם מקור (https) וסוג מקור. עריכה מחזירה את המפרט ל״לא מאומת״. שדה חסר נשאר ״לא ידוע״ ולא מנוחש.</p></div></header>
      <section className="dp-panel"><h2>סטטוס</h2>
        <p>{(["unverified", "verified", "disputed", "rejected"] as const).map((s) => `${STATUS[s]}: ${counts.get(s) ?? 0}`).join(" · ")}</p></section>
      <section className="dp-panel"><h2>הוספת מפרט</h2><NewSpec categories={SPEC_SCHEMAS.map((s) => ({ value: s.category, label: s.label }))} /></section>
      {conflicts.length > 0 && <section className="dp-panel"><h2>סתירות ({conflicts.length})</h2>
        <ul>{conflicts.map((c, i) => <li key={i}><code dir="ltr">{c.identity}</code> · <b>{c.key}</b>: {c.values.map((v) => `#${v.id}=${JSON.stringify(v.value)} (${STATUS[v.status as keyof typeof STATUS] ?? v.status})`).join(" ≠ ")}</li>)}</ul></section>}
      <section className="dp-panel"><h2>תור אימות ({queue.length})</h2>
        {queue.length === 0 ? <p className="dp-muted">אין מפרטים הממתינים לאימות.</p> : <ul className="dp-list">{queue.map((r) => {
          const miss = missingFields(r.category, r.attrs);
          return <li key={r.id}><b dir="auto">{r.manufacturer} {r.model}</b> <span className="dp-muted">· {cat(r.category)} · {STATUS[r.status as keyof typeof STATUS]}{r.mpn && <> · מק״ט <code dir="ltr">{r.mpn}</code></>}</span>
            <div className="dp-muted">{miss.length ? `חסר: ${miss.map((m) => m.label).join(", ")}` : "כל השדות הוזנו"}</div>
            <DecideSpec id={r.id} sourceUrl={r.source_url} /></li>; })}</ul>}</section>
      <section className="dp-panel"><h2>כל המפרטים ({rows.length})</h2>
        <table className="dp-table"><thead><tr><th>מוצר</th><th>קטגוריה</th><th>סטטוס</th><th>מקור</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td dir="auto">{r.manufacturer} {r.model}</td><td>{cat(r.category)}</td><td>{STATUS[r.status as keyof typeof STATUS] ?? r.status}</td><td>{r.source_url ? <a href={r.source_url} rel="noopener noreferrer nofollow" target="_blank">מקור</a> : "—"}</td></tr>)}</tbody></table></section>
    </>
  );
}
