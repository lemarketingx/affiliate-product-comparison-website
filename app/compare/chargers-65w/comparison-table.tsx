"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export type ChargerRow = {
  id: string;
  name: string;
  supplierTitle: string;
  price: string | null;
  freshness: string | null;
};

const savedKey = "dealpilot-saved-chargers-65w";

export function ComparisonTable({ rows }: { rows: ChargerRow[] }) {
  const [saved, setSaved] = useState<string[]>([]);
  const [onlySaved, setOnlySaved] = useState(false);

  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(savedKey) ?? "[]");
      if (Array.isArray(stored)) {
        setSaved(stored.filter((id): id is string => typeof id === "string" && /^\d{4,24}$/.test(id)).slice(0, 50));
      }
    } catch {}
  }, []);

  function toggleSaved(id: string) {
    const next = saved.includes(id) ? saved.filter((item) => item !== id) : [...saved, id];
    setSaved(next);
    try { localStorage.setItem(savedKey, JSON.stringify(next)); } catch {}
  }

  const visible = onlySaved ? rows.filter((row) => saved.includes(row.id)) : rows;
  return <>
    <label className="fp-inline-check">
      <input type="checkbox" checked={onlySaved} onChange={(event) => setOnlySaved(event.target.checked)} />
      הציגו רק דגמים ששמרתי ({rows.filter((row) => saved.includes(row.id)).length})
    </label>
    <p className="fp-fine">רשימת ההשוואה נשמרת בדפדפן הזה.</p>
    {visible.length ? <div className="sr-compare-scroll" role="region" aria-label="השוואת מטענים" tabIndex={0}>
      <table className="sr-compare-table">
        <thead><tr><th scope="col">דגם ומותג</th><th scope="col">מחיר ספק לפני משלוח</th><th scope="col">מחיר ומשלוח בקופה</th></tr></thead>
        <tbody>{visible.map((row) => <tr key={row.id}>
          <th scope="row">
            <Link href={"/products/" + row.id} dir="auto">{row.name}</Link>
            <details><summary>כותרת הספק</summary><p dir="auto">{row.supplierTitle}</p></details>
            <label className="fp-inline-check">
              <input type="checkbox" aria-label={"שמירה להשוואה " + row.name} checked={saved.includes(row.id)} onChange={() => toggleSaved(row.id)} />
              שמירה להשוואה
            </label>
          </th>
          <td>{row.price ? <><bdi>{row.price}</bdi><small>{row.freshness ?? "מועד בדיקה אינו זמין"}</small></> : "אין מחיר עדכני"}</td>
          <td><a href={"/go/" + row.id + "?source=catalog&placement=chargers"} target="_blank" rel="sponsored noopener noreferrer">לבדיקת ההצעה ב־AliExpress</a></td>
        </tr>)}</tbody>
      </table>
    </div> : <p>הדגמים השמורים שזמינים בקטלוג יופיעו כאן.</p>}
  </>;
}
