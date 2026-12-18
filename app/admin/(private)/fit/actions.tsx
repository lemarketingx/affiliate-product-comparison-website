"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Option = { value: string; label: string };
async function post(body: unknown) {
  const res = await fetch("/api/admin/fit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

/** Recomputes FIT matches from the stored catalog (no provider calls). */
export function SyncButton({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  const [state, setState] = useState("");
  return (
    <div>
      <button type="button" className="dp-btn" disabled={disabled || state === "…"} onClick={async () => {
        setState("…");
        const { ok, data } = await post({ action: "sync" }).catch(() => ({ ok: false, data: {} as Record<string, unknown> }));
        setState(ok ? `נשמרו ${data.matches} התאמות` : "הסנכרון נכשל: " + (data.code ?? "UNKNOWN"));
        router.refresh();
      }}>סנכרון התאמות עכשיו</button>
      <p className="dp-muted" role="status">{state === "…" ? "מחשב…" : state}</p>
    </div>
  );
}

/** Approve / reject / clear one product–model pair. */
export function DecideButtons({ productId, model, decided }: { productId: string; model: string; decided?: "approve" | "reject" }) {
  const router = useRouter();
  const [state, setState] = useState("");
  const act = async (decision: "approve" | "reject" | "clear") => {
    setState("…");
    const { ok, data } = await post({ action: "decide", productId, model, decision }).catch(() => ({ ok: false, data: {} as Record<string, unknown> }));
    setState(ok ? "" : String(data.code ?? "ERROR"));
    router.refresh();
  };
  return (
    <span className="dp-fit-actions">
      {decided ? (
        <button type="button" className="dp-btn dp-btn-small dp-btn-secondary" disabled={state === "…"} onClick={() => act("clear")}>ביטול החלטה</button>
      ) : (
        <>
          <button type="button" className="dp-btn dp-btn-small" disabled={state === "…"} onClick={() => act("approve")}>אישור</button>
          <button type="button" className="dp-btn dp-btn-small dp-btn-secondary" disabled={state === "…"} onClick={() => act("reject")}>דחייה</button>
        </>
      )}
      {state && state !== "…" && <small role="status">{state}</small>}
    </span>
  );
}

/** Correct a match: pick the exact model, the kinds and origin, then approve (verified, manual). */
export function CorrectForm({ productId, models, kinds, defaultKinds }: { productId: string; models: Option[]; kinds: Option[]; defaultKinds: string[] }) {
  const router = useRouter();
  const [state, setState] = useState("");
  return (
    <details className="dp-fit-correct-wrap">
    <summary>תיקון / שיוך לדגם</summary>
    <form className="dp-fit-correct" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setState("…");
      const { ok, data } = await post({
        action: "decide", productId, decision: "approve", model: f.get("model"),
        kinds: f.getAll("kind"), origin: f.get("origin"), note: f.get("note"),
      }).catch(() => ({ ok: false, data: {} as Record<string, unknown> }));
      setState(ok ? "נשמר" : String(data.code ?? "ERROR"));
      router.refresh();
    }}>
      <select name="model" required aria-label="דגם" defaultValue="">
        <option value="" disabled>דגם…</option>
        {models.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
      </select>
      <fieldset>
        <legend className="dp-muted">סוג</legend>
        {kinds.map((k) => (
          <label key={k.value}><input type="checkbox" name="kind" value={k.value} defaultChecked={defaultKinds.includes(k.value)} /> {k.label}</label>
        ))}
      </fieldset>
      <select name="origin" aria-label="מקור" defaultValue="">
        <option value="">מקור: לפי הכותרת</option>
        <option value="compatible">תחליפי</option>
        <option value="original">מקורי (רק עם אסמכתה)</option>
      </select>
      <input name="note" maxLength={200} placeholder="אסמכתה / הערה" aria-label="הערה" />
      <button type="submit" className="dp-btn dp-btn-small" disabled={state === "…"}>אישור התאמה</button>
      {state && state !== "…" && <small role="status">{state}</small>}
    </form>
    </details>
  );
}

/** Add a manufacturer-evidence record. "verified" is accepted by the server only with a part number, an official https page,
 *  a quote, a check date and (for a listing) a listing identity; otherwise the server returns a short code. */
export function VerificationForm({ models, kinds }: { models: Option[]; kinds: Option[] }) {
  const router = useRouter();
  const [state, setState] = useState("");
  return (
    <form className="dp-fit-correct" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const g = (k: string) => String(f.get(k) ?? "");
      setState("…");
      const { ok, data } = await post({ action: "verify_save", record: {
        model: g("model"), kind: g("kind"), level: g("level"), partNumber: g("partNumber"), sourceUrl: g("sourceUrl"), sourceName: g("sourceName"),
        checkedAt: g("checkedAt"), evidence: g("evidence"), limitations: g("limitations"), listingId: g("listingId"),
        listingIdentity: g("listingIdentity") || "none", listingEvidence: g("listingEvidence"),
      } }).catch(() => ({ ok: false, data: {} as Record<string, unknown> }));
      setState(ok ? "נשמר" : String(data.code ?? "ERROR"));
      if (ok) (e.target as HTMLFormElement).reset();
      router.refresh();
    }}>
      <select name="model" required aria-label="דגם" defaultValue="">
        <option value="" disabled>דגם…</option>
        {models.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
      </select>
      <select name="kind" required aria-label="סוג אביזר" defaultValue="">
        <option value="" disabled>סוג…</option>
        {kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
      </select>
      <select name="level" required aria-label="רמה" defaultValue="possible">
        <option value="possible">אפשרי (בלי אסמכתה מלאה)</option>
        <option value="verified">מאומת (אסמכתה מלאה)</option>
        <option value="rejected">נדחה</option>
      </select>
      <input name="partNumber" maxLength={40} placeholder="מק״ט יצרן" aria-label="מק״ט יצרן" dir="ltr" />
      <input name="sourceUrl" maxLength={500} placeholder="https:// עמוד היצרן" aria-label="כתובת מקור" dir="ltr" />
      <input name="sourceName" maxLength={120} placeholder="שם המקור" aria-label="שם המקור" />
      <input name="checkedAt" type="date" aria-label="תאריך בדיקה" />
      <textarea name="evidence" maxLength={600} placeholder="ציטוט מילולי מעמוד היצרן" aria-label="ציטוט" />
      <input name="limitations" maxLength={300} placeholder="הגבלות (חובה ברמה אפשרי)" aria-label="הגבלות" />
      <input name="listingId" maxLength={24} placeholder="מזהה מוצר ברשימה (רשות)" aria-label="מזהה מוצר" dir="ltr" />
      <select name="listingIdentity" aria-label="זהות הרשימה" defaultValue="none">
        <option value="none">הרשימה לא אומתה כחלק</option>
        <option value="oem_sku_in_listing">מק״ט היצרן מופיע ברשימה</option>
        <option value="admin_confirmed">אושר ידנית</option>
      </select>
      <input name="listingEvidence" maxLength={300} placeholder="איפה מופיע המק״ט ברשימה / הערת אדמין" aria-label="ראיית זהות" />
      <button type="submit" className="dp-btn dp-btn-small" disabled={state === "…"}>שמירת רשומה</button>
      {state && state !== "…" && <small role="status">{state}</small>}
    </form>
  );
}

export function DeleteVerification({ id }: { id: number }) {
  const router = useRouter();
  const [state, setState] = useState("");
  return (
    <span>
      <button type="button" className="dp-btn dp-btn-small dp-btn-secondary" disabled={state === "…"} onClick={async () => {
        setState("…");
        const { ok, data } = await post({ action: "verify_delete", id }).catch(() => ({ ok: false, data: {} as Record<string, unknown> }));
        setState(ok ? "" : String(data.code ?? "ERROR"));
        router.refresh();
      }}>מחיקה</button>
      {state && state !== "…" && <small role="status">{state}</small>}
    </span>
  );
}
