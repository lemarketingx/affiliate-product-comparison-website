"use client";
import { useEffect, useState } from "react";

type Opt = { key: string; brand: string; name: string };
type Props = {
  devices: { slug: string; label: string }[];
  brands: { slug: string; name: string }[];
  models: Opt[];
  kinds: { slug: string; label: string }[];
  initial?: { brand?: string; model?: string; kind?: string };
};

/* Four steps: device type, brand, exact model, accessory kind. A plain GET form: it works
   without JavaScript (all models, grouped by brand); with JavaScript the model list follows the brand. */
export function FitFinder({ devices, brands, models, kinds, initial = {} }: Props) {
  const [brand, setBrand] = useState(initial.brand ?? "");
  const [model, setModel] = useState(initial.model ?? "");
  const shown = brand ? models.filter((m) => m.brand === brand) : models;
  return (
    <form action="/fit" method="get" className="fit-finder" aria-labelledby="fit-finder-title">
      <h2 id="fit-finder-title">בחרו את המכשיר שלכם</h2>
      <ol className="fit-steps">
        <li>
          <label htmlFor="fit-type"><b aria-hidden="true">1</b>סוג מכשיר</label>
          <select id="fit-type" name="type" defaultValue={devices[0]?.slug}>
            {devices.map((d) => <option key={d.slug} value={d.slug}>{d.label}</option>)}
          </select>
        </li>
        <li>
          <label htmlFor="fit-brand"><b aria-hidden="true">2</b>מותג</label>
          <select id="fit-brand" name="brand" value={brand} onChange={(e) => { setBrand(e.target.value); setModel(""); }}>
            <option value="">כל המותגים</option>
            {brands.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}
          </select>
        </li>
        <li>
          <label htmlFor="fit-model"><b aria-hidden="true">3</b>דגם מדויק</label>
          <select id="fit-model" name="model" required value={model} onChange={(e) => setModel(e.target.value)}>
            <option value="" disabled>בחרו דגם</option>
            {brands.filter((b) => !brand || b.slug === brand).map((b) => (
              <optgroup key={b.slug} label={b.name}>
                {shown.filter((m) => m.brand === b.slug).map((m) => <option key={m.key} value={m.key}>{b.name} {m.name}</option>)}
              </optgroup>
            ))}
          </select>
        </li>
        <li>
          <label htmlFor="fit-kind"><b aria-hidden="true">4</b>סוג אביזר</label>
          <select id="fit-kind" name="kind" defaultValue={initial.kind ?? ""}>
            <option value="">כל האביזרים</option>
            {kinds.map((k) => <option key={k.slug} value={k.slug}>{k.label}</option>)}
          </select>
        </li>
      </ol>
      <button type="submit" className="fit-go">בואו נראה מה מתאים</button>
    </form>
  );
}

/** "My model is not listed": an anonymous, letters-and-digits-only note for the catalog team. */
export function MissingModel() {
  const [state, setState] = useState<"idle" | "sent">("idle");
  return (
    <form className="fit-missing" onSubmit={(e) => {
      e.preventDefault();
      const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
      if (q.length < 2) return;
      void fetch("/api/fit/event", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ event: "missing_model", query: q }), keepalive: true }).catch(() => undefined);
      setState("sent");
    }}>
      <label htmlFor="fit-missing-q">הדגם שלכם לא ברשימה?</label>
      <div>
        <input id="fit-missing-q" name="q" maxLength={40} placeholder="למשל Roborock S9" autoComplete="off" disabled={state === "sent"} />
        <button type="submit" disabled={state === "sent"}>{state === "sent" ? "נרשם, תודה" : "ספרו לנו"}</button>
      </div>
      <small>נשמר רק שם הדגם, בלי פרטים מזהים.</small>
    </form>
  );
}

/** Anonymous usage count (view, search, no results). Same-origin POST; never blocks the page. */
export function FitBeacon({ event, model, kind }: { event: "view" | "search" | "no_results"; model?: string; kind?: string }) {
  useEffect(() => {
    const body = JSON.stringify({ event, model, kind });
    try {
      if (!navigator.sendBeacon?.("/api/fit/event", new Blob([body], { type: "application/json" })))
        void fetch("/api/fit/event", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => undefined);
    } catch {}
  }, [event, model, kind]);
  return null;
}
