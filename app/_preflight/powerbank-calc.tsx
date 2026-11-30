"use client";
import { useId, useState } from "react";
import { estimateCharges } from "../../lib/preflight/powerbank-calc";
import { ClaimText } from "./claim";
import { SOURCES } from "../../lib/preflight/sources";

const capacity = (value: string) => value.trim() ? Number(value.replace(/[,\s]/g, "")) : NaN;

export function PowerbankCalc() {
  const id = useId();
  const [bank, setBank] = useState("10000");
  const [phone, setPhone] = useState("4500");
  const r = estimateCharges({ bankMah: capacity(bank), phoneMah: capacity(phone) });
  return (
    <section id="powerbank-calculator" className="fp-calc" aria-labelledby={id + "t"}>
      <span className="fp-kicker">מחשבון</span>
      <h2 id={id + "t"}>כמה טעינות זה ייתן באמת?</h2>
      <div className="fp-calc-grid">
        <label><span>קיבולת מהאריזה (mAh)</span><input inputMode="numeric" value={bank} onChange={(e) => setBank(e.target.value)} /></label>
        <label><span>סוללת הטלפון (mAh)</span><input inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      </div>
      <label>בחירה מהירה לפי קיבולת הטלפון <select value={["4000", "4500", "5000", "6000"].includes(phone) ? phone : ""} onChange={(e) => { if (e.target.value) setPhone(e.target.value); }}>
        <option value="">הזינו קיבולת מהמפרט</option>
        {["4000", "4500", "5000", "6000"].map((value) => <option key={value} value={value}>{Number(value).toLocaleString("en-US")} mAh</option>)}
      </select></label>
      <div className="fp-calc-out" role="status" aria-live="polite">
        {r.ok ? (
          <>
            <p>בערך <strong dir="ltr">{r.charges}</strong> טעינות שוות ערך ({r.bankWh}Wh).</p>
            {r.over100Wh && (
              <p><ClaimText claim={{ text: "מעל 100Wh: לפי הנחיות IATA, סוללת גיבוי בקיבולת זו אסורה בכבודת נוסעים. בדקו את דירוג ה־Wh שמודפס על המוצר ואת כללי חברת התעופה.", source: SOURCES.powerBanks }} /></p>
            )}
            <details><summary>ההנחות שמאחורי המספר</summary><ul>{r.assumptions.map((a) => <li key={a}>{a}</li>)}</ul></details>
          </>
        ) : (
          <p className="fp-calc-err">{r.error}</p>
        )}
      </div>
    </section>
  );
}
