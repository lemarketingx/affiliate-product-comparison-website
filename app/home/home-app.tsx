"use client";

import { Illustration } from "../illustrations";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { withHandoff } from "../../lib/tachles/handoff";
import {
  checkLinkFor, groupByRoom, HOME_STORAGE_KEY, ITEM_LIMIT, newId, parseHome, reminders, repurchaseList, ROOMS, serializeHome,
  warranty, type HomeItem, type HomeState, type Room,
} from "../../lib/tachles/home";

const blank = { name: "", model: "", room: "סלון" as Room, purchasedAt: "", warrantyMonths: "" };
const STATE_LABEL = { overdue: "באיחור", soon: "בקרוב", ok: "תקין", never_done: "אין תאריך" } as const;
const W_LABEL = { unknown: "אחריות: לא הוזנה", active: "באחריות", ending_soon: "האחריות מסתיימת בקרוב", expired: "האחריות הסתיימה" } as const;
const fmt = new Intl.DateTimeFormat("he-IL", { dateStyle: "medium", timeZone: "UTC" });

export function HomeApp({ prefill = null }: { prefill?: { name: string; model: string; budget: number | null } | null }) {
  const [state, setState] = useState<HomeState | null>(null);
  const [storageError, setStorageError] = useState(false);
  const [form, setForm] = useState(prefill ? { ...blank, name: prefill.name, model: prefill.model } : blank);
  const [fitLinks, setFitLinks] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [msg, setMsg] = useState("");
  const importRef = useRef<HTMLInputElement>(null);

  // Reading localStorage is only possible after hydration, so state is set once from an effect.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try { setState(parseHome(localStorage.getItem(HOME_STORAGE_KEY))); } catch { setState({ v: 1, items: [] }); setStorageError(true); }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */
  const save = useCallback((next: HomeState) => {
    setState(next);
    try { localStorage.setItem(HOME_STORAGE_KEY, serializeHome(next)); setStorageError(false); } catch { setStorageError(true); }
  }, []);
  // FIT reference data is loaded only when the user has items: it is large and most visitors start empty.
  useEffect(() => {
    if (!state?.items.length) return;
    let live = true;
    import("../../lib/tachles/home-links").then((m) => {
      if (!live) return;
      const out: Record<string, string> = {};
      for (const i of state.items) { const l = m.fitLinkFor(i); if (l) out[i.id] = l; }
      setFitLinks(out);
    });
    return () => { live = false; };
  }, [state]);

  const items = useMemo(() => state?.items ?? [], [state]);
  const rs = useMemo(() => reminders(items), [items]);
  const buy = repurchaseList(rs);
  const rooms = groupByRoom(items);

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!state || items.length >= ITEM_LIMIT || !form.name.trim()) return;
    const wm = Number(form.warrantyMonths);
    const it: HomeItem = { id: newId(), name: form.name, model: form.model, room: form.room, purchasedAt: form.purchasedAt || null,
      warrantyMonths: wm > 0 ? Math.round(wm) : null, note: "", upkeep: [], catalogId: null, projectId: null, watchTarget: null };
    const parsed = parseHome(serializeHome({ v: 1, items: [it] })).items[0];
    if (!parsed) return;
    save({ v: 1, items: [...items, parsed] }); setForm(blank); setMsg("המוצר נוסף.");
  }
  const patch = (id: string, f: (i: HomeItem) => HomeItem) => state && save({ v: 1, items: items.map((i) => (i.id === id ? f(i) : i)) });
  function addUpkeep(id: string, label: string, days: number, consumable: boolean) {
    if (!label.trim() || !(days >= 1)) return;
    patch(id, (i) => ({ ...i, upkeep: [...i.upkeep, { id: newId(), label: label.trim().slice(0, 80), everyDays: Math.min(3650, Math.round(days)), lastDoneAt: null, consumable }].slice(0, 12) }));
  }
  const today = () => new Date().toISOString().slice(0, 10);
  function exportData() {
    const url = URL.createObjectURL(new Blob([serializeHome({ v: 1, items })], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = "tachles-home.json"; a.click(); URL.revokeObjectURL(url);
  }
  async function importData(f: File | undefined) {
    if (!f || f.size > 500_000) { setMsg("הקובץ גדול מדי או חסר."); return; }
    const p = parseHome(await f.text());
    if (!p.items.length) { setMsg("לא נמצאו מוצרים תקינים בקובץ."); return; }
    save(p); setMsg(`נטענו ${p.items.length} מוצרים.`);
  }
  function wipe() {
    try { localStorage.removeItem(HOME_STORAGE_KEY); } catch { /* storage unavailable: state is cleared below */ }
    setState({ v: 1, items: [] }); setConfirmDelete(false); setMsg("כל המידע האישי נמחק מהדפדפן הזה.");
  }

  if (!state) return <p className="hm-fine" role="status">טוען…</p>;
  return (
    <div className="hm-grid">
      {storageError && <p className="hm-warn" role="alert">הדפדפן לא מאפשר לשמור נתונים. מה שתזינו יאבד ברענון. אפשר לייצא לקובץ.</p>}
      <p className="hm-fine" role="status" aria-live="polite">{msg}</p>

      <section className="hm-card" aria-labelledby="hm-add">
        <h2 id="hm-add">הוספת מוצר</h2>
        <form onSubmit={add} className="hm-form">
          <label>שם המוצר<input required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="למשל: שואב רובוטי" /></label>
          <label>דגם (אם ידוע)<input maxLength={60} value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} placeholder="למשל: Roborock S8" dir="auto" /></label>
          <label>חדר<select value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value as Room })}>{ROOMS.map((r) => <option key={r}>{r}</option>)}</select></label>
          <label>תאריך רכישה<input type="date" max={today()} value={form.purchasedAt} onChange={(e) => setForm({ ...form, purchasedAt: e.target.value })} /></label>
          <label>אחריות (חודשים)<input type="number" inputMode="numeric" min={1} max={120} value={form.warrantyMonths} onChange={(e) => setForm({ ...form, warrantyMonths: e.target.value })} /></label>
          <button className="st-cta" type="submit" disabled={items.length >= ITEM_LIMIT}>הוסיפו לבית</button>
        </form>
        <p className="hm-fine">אפשר להשאיר תאריך ואחריות ריקים. אנחנו לא ממציאים אחריות: אם לא הוזנה, היא מסומנת כלא ידועה.</p>
      </section>

      {items.length === 0 ? (
        <section className="hm-card hm-empty"><Illustration name="home" /><h2>עוד אין כאן מוצרים</h2><p>הוסיפו מוצר ראשון, ונציג לו אחריות, תחזוקה וחלקים מתאימים. אפשר גם <Link href="/check">לבדוק מוצר לפני קנייה</Link> או <Link href="/start">לתכנן קנייה</Link>.</p></section>
      ) : (<>
        {buy.length > 0 && <section className="hm-card" aria-labelledby="hm-buy"><h2 id="hm-buy">רשימת רכישה חוזרת</h2>
          <ul className="hm-list">{buy.map((r) => <li key={r.upkeep.id}><b>{r.upkeep.label}</b> · {r.itemName} · {STATE_LABEL[r.state]}{fitLinks[r.itemId] && <> · <Link href={withHandoff(fitLinks[r.itemId], { from: "home", ret: "/home" })}>לחלקים מתאימים</Link></>}</li>)}</ul></section>}
        <section className="hm-card" aria-labelledby="hm-rem"><h2 id="hm-rem">תזכורות תחזוקה</h2>
          {rs.length === 0 ? <p className="hm-fine">לא הגדרתם עדיין משימות תחזוקה. הוסיפו למוצר למטה.</p> :
            <ul className="hm-list">{rs.map((r) => <li key={r.upkeep.id} className={"is-" + r.state}>
              <b>{r.upkeep.label}</b> · {r.itemName} · <span className="hm-chip">{STATE_LABEL[r.state]}</span>
              {r.dueInDays !== null && <span className="hm-fine"> {r.dueInDays < 0 ? `לפני ${-r.dueInDays} ימים` : `בעוד ${r.dueInDays} ימים`}</span>}
              {" "}<button type="button" className="hm-link" onClick={() => patch(r.itemId, (i) => ({ ...i, upkeep: i.upkeep.map((u) => (u.id === r.upkeep.id ? { ...u, lastDoneAt: today() } : u)) }))}>סמנו שבוצע היום</button>
            </li>)}</ul>}
          <p className="hm-fine">התזכורות מוצגות כאן כשהעמוד פתוח. אין שליחת הודעות חיצוניות.</p></section>
        {[...rooms].map(([room, list]) => (
          <section className="hm-card" key={room} aria-label={room}><h2>{room}</h2>
            <ul className="hm-items">{list.map((i) => { const w = warranty(i); return (
              <li key={i.id}><div className="hm-row"><div><h3 dir="auto">{i.name}{i.model && <span className="hm-fine"> · <bdi>{i.model}</bdi></span>}</h3>
                <p className={"hm-w is-" + w.status}>{W_LABEL[w.status]}{w.endsAt && <> · עד {fmt.format(new Date(w.endsAt))}</>}</p></div>
                <div className="hm-acts">
                  <Link href={withHandoff(checkLinkFor(i), { from: "home", ret: "/home" })}>בדקו מחיר</Link>
                  <Link href={withHandoff("/start?q=" + encodeURIComponent((i.name + " " + i.model).trim().slice(0, 120)), { from: "home", ret: "/home" })}>תכננו פרויקט סביב הפריט</Link>
                  {fitLinks[i.id] ? <Link href={withHandoff(fitLinks[i.id], { from: "home", ret: "/home" })}>חלקים ואביזרים מתאימים</Link> : <span className="hm-fine">חלקים מתאימים: אין דגם מוכר ב־FIT</span>}
                  <button type="button" className="hm-link" onClick={() => patch(i.id, (x) => ({ ...x, room: ROOMS[(ROOMS.indexOf(x.room) + 1) % ROOMS.length] }))}>העבירו חדר</button>
                  <button type="button" className="hm-link hm-del" aria-label={"מחיקת " + i.name} onClick={() => save({ v: 1, items: items.filter((x) => x.id !== i.id) })}>מחיקה</button>
                </div></div>
                <UpkeepForm onAdd={(l, d, c) => addUpkeep(i.id, l, d, c)} />
              </li>); })}</ul></section>))}
      </>)}

      <section className="hm-card" aria-labelledby="hm-data">
        <h2 id="hm-data">המידע שלכם</h2>
        <p className="hm-fine">הכול נשמר בדפדפן הזה. אין חשבון ואין גיבוי בענן, ולכן כדאי לייצא קובץ מדי פעם. זיהוי לפי תמונה, ברקוד והתראות חיצוניות עדיין לא זמינים.</p>
        <div className="hm-acts">
          <button type="button" className="hm-btn" onClick={exportData} disabled={!items.length}>ייצוא לקובץ</button>
          <button type="button" className="hm-btn" onClick={() => importRef.current?.click()}>ייבוא מקובץ</button>
          <input ref={importRef} type="file" accept="application/json" hidden onChange={(e) => importData(e.target.files?.[0])} />
          {!confirmDelete ? <button type="button" className="hm-btn hm-del" onClick={() => setConfirmDelete(true)} disabled={!items.length}>מחיקת כל המידע</button>
            : <><span>למחוק הכול? אי אפשר לשחזר.</span><button type="button" className="hm-btn hm-del" onClick={wipe}>כן, מחקו</button><button type="button" className="hm-btn" onClick={() => setConfirmDelete(false)}>ביטול</button></>}
        </div>
      </section>
    </div>
  );
}

function UpkeepForm({ onAdd }: { onAdd: (label: string, days: number, consumable: boolean) => void }) {
  const [l, setL] = useState(""); const [d, setD] = useState("90"); const [c, setC] = useState(false);
  return (
    <details className="hm-up"><summary>הוספת משימת תחזוקה</summary>
      <div className="hm-form">
        <label>מה עושים<input maxLength={80} value={l} onChange={(e) => setL(e.target.value)} placeholder="למשל: החלפת פילטר" /></label>
        <label>כל כמה ימים<input type="number" inputMode="numeric" min={1} max={3650} value={d} onChange={(e) => setD(e.target.value)} /></label>
        <label className="hm-check"><input type="checkbox" checked={c} onChange={(e) => setC(e.target.checked)} /> חלק מתכלה (לרשימת רכישה חוזרת)</label>
        <button type="button" className="hm-btn" onClick={() => { onAdd(l, Number(d), c); setL(""); }}>הוסיפו</button>
      </div>
    </details>
  );
}
