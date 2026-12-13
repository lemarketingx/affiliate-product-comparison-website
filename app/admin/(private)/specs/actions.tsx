"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

async function post(body: unknown) {
  const res = await fetch("/api/admin/specs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { ok: res.ok, data: (await res.json().catch(() => ({}))) as { code?: string } };
}

export function DecideSpec({ id, sourceUrl }: { id: number; sourceUrl: string | null }) {
  const router = useRouter();
  const [url, setUrl] = useState(sourceUrl ?? "");
  const [kind, setKind] = useState("manufacturer");
  const [msg, setMsg] = useState("");
  const act = async (decision: "verify" | "dispute" | "reject") => {
    setMsg("…");
    const { ok, data } = await post({ action: "decide", id, decision, source_url: url, source_kind: kind }).catch(() => ({ ok: false, data: { code: "NETWORK" } }));
    setMsg(ok ? "" : String(data.code ?? "ERROR")); router.refresh();
  };
  return (
    <div className="dp-fit-actions">
      <input aria-label="קישור למקור (https)" dir="ltr" placeholder="https://… מקור" value={url} onChange={(e) => setUrl(e.target.value)} />
      <select aria-label="סוג מקור" value={kind} onChange={(e) => setKind(e.target.value)}>
        <option value="manufacturer">יצרן</option><option value="supplier_feed">פיד ספק</option><option value="retailer">קמעונאי</option><option value="admin_entry">הזנה ידנית</option>
      </select>
      <button type="button" className="dp-btn dp-btn-small" disabled={msg === "…" || !url} onClick={() => act("verify")}>אימות</button>
      <button type="button" className="dp-btn dp-btn-small dp-btn-secondary" disabled={msg === "…"} onClick={() => act("dispute")}>סימון כשנוי במחלוקת</button>
      <button type="button" className="dp-btn dp-btn-small dp-btn-secondary" disabled={msg === "…"} onClick={() => act("reject")}>פסילה</button>
      {msg && msg !== "…" && <small role="status">{msg}</small>}
    </div>
  );
}

export function NewSpec({ categories }: { categories: { value: string; label: string }[] }) {
  const router = useRouter();
  const [f, setF] = useState({ category: categories[0]?.value ?? "", manufacturer: "", model: "", mpn: "", attrs: "{}", source_url: "", source_kind: "manufacturer" });
  const [msg, setMsg] = useState("");
  return (
    <form className="dp-form" onSubmit={async (e) => {
      e.preventDefault();
      let attrs: unknown; try { attrs = JSON.parse(f.attrs); } catch { setMsg("JSON לא תקין במאפיינים"); return; }
      setMsg("…");
      const { ok, data } = await post({ action: "save", ...f, attrs }).catch(() => ({ ok: false, data: { code: "NETWORK" } }));
      setMsg(ok ? "נשמר כלא מאומת" : String(data.code ?? "ERROR")); if (ok) router.refresh();
    }}>
      <label>קטגוריה<select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></label>
      <label>יצרן<input required value={f.manufacturer} onChange={(e) => setF({ ...f, manufacturer: e.target.value })} /></label>
      <label>דגם<input required dir="ltr" value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} /></label>
      <label>מק״ט יצרן<input dir="ltr" value={f.mpn} onChange={(e) => setF({ ...f, mpn: e.target.value })} /></label>
      <label>מאפיינים (JSON לפי הסכמה)<textarea dir="ltr" rows={4} value={f.attrs} onChange={(e) => setF({ ...f, attrs: e.target.value })} /></label>
      <label>קישור למקור (https)<input dir="ltr" value={f.source_url} onChange={(e) => setF({ ...f, source_url: e.target.value })} /></label>
      <label>סוג מקור<select value={f.source_kind} onChange={(e) => setF({ ...f, source_kind: e.target.value })}><option value="manufacturer">יצרן</option><option value="supplier_feed">פיד ספק</option><option value="retailer">קמעונאי</option><option value="admin_entry">הזנה ידנית</option></select></label>
      <button className="dp-btn" type="submit">שמירה (תמיד כלא מאומת)</button>
      {msg && <small role="status">{msg}</small>}
    </form>
  );
}
