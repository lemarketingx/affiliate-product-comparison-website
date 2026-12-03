"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const REASONS: Record<string, string> = { no_price: "אין מחיר", no_image: "אין תמונה מ־KSP", bad_name: "שם לא תקין", no_category: "אין קטגוריה", restricted: "מוצר מוגבל לקידום" };

/** Publishes every eligible KSP draft in batches (server-side, time-boxed). Held drafts stay drafts, with a reason. */
export default function PublishEligible({ eligible }: { eligible: number | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function go() {
    if (!confirm("לפרסם את כל טיוטות KSP הכשירות? מוצרים בלי מחיר, תמונה, שם תקין או קטגוריה, ומוצרים מוגבלים, יישארו טיוטה.")) return;
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/admin/providers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "publish_eligible" }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(typeof d.code === "string" ? d.code : "ACTION_FAILED");
      const held = Object.entries((d.held ?? {}) as Record<string, number>).map(([k, n]) => `${REASONS[k] ?? k}: ${n.toLocaleString("he-IL")}`).join(" · ");
      setMsg(`פורסמו ${Number(d.published).toLocaleString("he-IL")}.${d.remaining_eligible ? ` נותרו ${Number(d.remaining_eligible).toLocaleString("he-IL")} כשירים, לחצו שוב.` : ""}${held ? ` נשארו טיוטה: ${held}.` : ""}`);
      router.refresh();
    } catch (e) { setMsg("הפעולה נכשלה: " + (e instanceof Error ? e.message : "ACTION_FAILED")); }
    finally { setBusy(false); }
  }
  return (
    <div className="dp-actions">
      <button type="button" className="btn btn-primary" onClick={go} disabled={busy}>{busy ? "מפרסם…" : `פרסום כל הכשירים${eligible ? ` (${eligible.toLocaleString("he-IL")})` : ""}`}</button>
      <p role="status" aria-live="polite" className="dp-muted">{msg}</p>
    </div>
  );
}
