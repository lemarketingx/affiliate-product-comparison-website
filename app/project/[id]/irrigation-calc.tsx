"use client";
import { useMemo, useState } from "react";
import { flowFromBucket, irrigationPlan } from "../../../lib/tachles/irrigation";

const num = (s: string) => { const n = Number(s.replace(",", ".")); return Number.isFinite(n) && n > 0 ? n : NaN; };

/** Every figure is the buyer's own measurement or the rating printed on the part they chose. */
export default function IrrigationCalc() {
  const [liters, setLiters] = useState(""); const [seconds, setSeconds] = useState("");
  const [count, setCount] = useState(""); const [lph, setLph] = useState("");
  const [rows, setRows] = useState("");
  const flow = flowFromBucket(num(liters), num(seconds));
  const r = useMemo(() => irrigationPlan({
    availableLph: flow, emitters: [{ count: num(count), lph: num(lph) }],
    rowLengthsM: rows.split(/[,\s+]+/).filter(Boolean).map(num),
  }), [flow, count, lph, rows]);
  return (
    <section className="pj-calc" aria-labelledby="pj-ic">
      <h2 id="pj-ic">מחשבון השקיה: לפי המדידות שלכם</h2>
      <p className="pj-fine">אנחנו לא מניחים כמויות. הזינו מדידות שלכם והספיקה שרשומה על האריזה של הטפטפת. התוצאה היא מינימום, לא תכנון מלא.</p>
      <div className="pj-calc-grid">
        <label>מבחן דלי: ליטרים שנאספו<input inputMode="decimal" value={liters} onChange={(e) => setLiters(e.target.value)} /></label>
        <label>מבחן דלי: שניות<input inputMode="decimal" value={seconds} onChange={(e) => setSeconds(e.target.value)} /></label>
        <label>מספר טפטפות או ממטרות<input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} /></label>
        <label>ספיקה לכל אחת (ליטר לשעה, לפי האריזה)<input inputMode="decimal" value={lph} onChange={(e) => setLph(e.target.value)} /></label>
        <label className="pj-calc-wide">אורכי השורות במטרים, מופרדים בפסיק<input inputMode="decimal" value={rows} onChange={(e) => setRows(e.target.value)} placeholder="למשל 8, 12.5" /></label>
      </div>
      <dl className="pj-calc-out" aria-live="polite">
        {flow !== null && <div><dt>ספיקת הברז</dt><dd dir="ltr">{Math.round(flow)} L/h</dd></div>}
        {r.demandLph > 0 && <div><dt>צריכה כוללת של הטפטפות</dt><dd dir="ltr">{r.demandLph} L/h</dd></div>}
        {r.minZones !== null && <div><dt>מספר אזורים מינימלי</dt><dd>{r.minZones}</dd></div>}
        {r.dripLineM > 0 && <div><dt>אורך צינור טפטוף, לפי המדידה</dt><dd dir="ltr">{r.dripLineM} m</dd></div>}
      </dl>
      <ul className="pj-fine">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>
    </section>
  );
}
