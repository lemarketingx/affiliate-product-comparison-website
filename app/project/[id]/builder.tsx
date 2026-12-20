"use client";
import { useEffect, useMemo, useState } from "react";
import { buildPlan, encodeAnswers, questionsFor, type Answers } from "../../../lib/preflight/plan";
import type { ProductType } from "../../../lib/preflight/types";
import { activeOffer, applyState, computeBasket, encodeState, suggestTrim, usablePrice, type BasketState, type Line } from "../../../lib/tachles/basket";
import { LEVEL_LABEL, templateReadiness } from "../../../lib/tachles/readiness";
import { linesFromPlan, type OfferMap } from "../../../lib/tachles/project";
import { calculateBasketCost } from "../../../lib/preflight/basket-cost";
import { IMPORT_TAX } from "../../../lib/preflight/import-tax";
import IrrigationCalc from "./irrigation-calc";
import { withHandoff } from "../../../lib/tachles/handoff";

const STATUS: Record<string, string> = { required: "חובה", in_box: "בדרך כלל כלול", recommended: "מומלץ", optional: "אופציונלי" };
const LEVEL_TONE: Record<string, string> = { NOT_READY: "is-no", PLANNING_READY: "is-plan", PARTIALLY_SHOPPABLE: "is-part", FULLY_SHOPPABLE: "is-full" };
const money = (n: number) => "₪" + n.toLocaleString("he-IL", { maximumFractionDigits: 2 });
const VERIFY: Record<string, string> = { verified: "מאומת", seller_stated: "לפי הצהרת המוכר", unknown: "לא נבדק" };

function age(observedAt: string | null, nowMs: number) {
  const t = observedAt ? Date.parse(observedAt) : NaN;
  if (!Number.isFinite(t)) return null;
  const h = Math.max(0, Math.round((nowMs - t) / 3_600_000));
  return h < 1 ? "נבדק לפני פחות משעה" : `נבדק לפני ${h} שעות`;
}

function ksp(observedAt: string | null) {
  const t = observedAt ? Date.parse(observedAt) : NaN;
  return Number.isFinite(t) ? `מחיר KSP שנשמר ב־${new Date(t).toLocaleDateString("he-IL")}; ייתכן שהשתנה, ולא נבדק מול KSP` : "מחיר KSP לא מתויג בתאריך";
}

export default function Builder({ type, offers, nowMs, initialAnswers, initialState, usdIls, freeText }: {
  type: ProductType; offers: OfferMap; nowMs: number; initialAnswers: Answers; initialState: BasketState; usdIls: number | null;
  freeText: { q: string; suggestion: { id: string; name: string } | null; understood: boolean };
}) {
  const [shipText, setShipText] = useState("");
  const [answers, setAnswers] = useState<Answers>(initialAnswers);
  const [state, setState] = useState<BasketState>(initialState);
  const [budgetText, setBudgetText] = useState(initialState.budget ? String(initialState.budget) : "");
  const [copied, setCopied] = useState(false);

  const questions = useMemo(() => questionsFor(type, answers), [type, answers]);
  const plan = useMemo(() => buildPlan(type, answers), [type, answers]);
  const lines = useMemo<Line[]>(() => applyState(linesFromPlan(type, answers, offers), state), [type, answers, offers, state]);
  const basket = useMemo(() => computeBasket(lines, { nowMs, budget: state.budget }), [lines, nowMs, state.budget]);
  const readiness = useMemo(() => templateReadiness(type.id, lines, nowMs), [type.id, lines, nowMs]);
  const trim = useMemo(() => (basket.overBudget && basket.overBudget > 0 && state.budget ? suggestTrim(lines, state.budget, nowMs) : null), [basket.overBudget, lines, state.budget, nowMs]);

  // The URL is the saved project: no account, no server. Reload or share and it comes back.
  const query = useMemo(() => {
    const p = new URLSearchParams();
    const a = encodeAnswers(answers); if (a) p.set("a", a);
    const s = encodeState(state); if (s) p.set("s", s);
    return p.toString();
  }, [answers, state]);
  useEffect(() => { window.history.replaceState(null, "", window.location.pathname + (query ? "?" + query : "")); }, [query]);
  const shareUrl = typeof window === "undefined" ? "" : window.location.origin + window.location.pathname + (query ? "?" + query : "");

  const set = (patch: Partial<BasketState>) => setState((s) => ({ ...s, ...patch }));
  const toggle = (list: "removed" | "have", id: string) => setState((s) => ({ ...s, [list]: s[list].includes(id) ? s[list].filter((x) => x !== id) : [...s[list], id] }));
  const setQty = (id: string, q: number) => setState((s) => ({ ...s, qty: { ...s.qty, [id]: Math.max(0, Math.min(99, q)) } }));

  function onBudget(v: string) {
    setBudgetText(v);
    const n = Number(v.replace(/[^\d]/g, ""));
    set({ budget: Number.isFinite(n) && n >= 50 && n <= 500000 ? n : null });
  }
  async function share() {
    try { await navigator.clipboard.writeText(shareUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the field below stays selectable */ }
  }

  return (
    <div className="pj">
      <header className="pj-head">
        <p className="st-kicker">תכנון פרויקט</p>
        <h1>{type.name}</h1>
        <p className="st-lead">{type.need}</p>
        <div className={"pj-level " + LEVEL_TONE[readiness.level]} role="status">
          <strong>{LEVEL_LABEL[readiness.level]}</strong>
          <span>{readiness.reasons.join(" ")}</span>
          {readiness.availabilityUnknown && <span>זמינות במלאי לא נבדקה: הספק אינו מוסר נתון כזה.</span>}
        </div>
      </header>

      <section className="pj-sec" aria-labelledby="pj-ft">
        <h2 id="pj-ft">ספרו במילים שלכם</h2>
        <form action={"/project/" + type.id} className="pj-ft">
          <label className="st-sr" htmlFor="pj-ftq">מה אתם רוצים לעשות</label>
          <input id="pj-ftq" name="q" defaultValue={freeText.q} maxLength={200} placeholder="למשל: מצלמה בחצר בלי חשמל, בתקציב 1,500" />
          <button type="submit" className="pj-btn">הבינו אותי</button>
        </form>
        {freeText.q && !freeText.understood && <p className="st-note" role="status">לא הצלחנו להבין. נסו לתאר מה רוצים להשיג, או בחרו תבנית אחרת.</p>}
        {freeText.suggestion && <p className="st-note" role="status">נראה שהתכוונתם ל<a href={"/project/" + freeText.suggestion.id + "?q=" + encodeURIComponent(freeText.q)}>{freeText.suggestion.name}</a>.</p>}
        {freeText.q && freeText.understood && !freeText.suggestion && state.budget && <p className="st-note" role="status">הבנו תקציב של {money(state.budget)} והחלנו אותו למטה.</p>}
      </section>

      {questions.length > 0 && (
        <section className="pj-sec" aria-labelledby="pj-q">
          <h2 id="pj-q">כמה שאלות קצרות</h2>
          {questions.map((q) => (
            <fieldset key={q.id} className="pj-q">
              <legend>{q.text}</legend>
              {q.hint && <p className="pj-hint">{q.hint}</p>}
              <div className="pj-opts">
                {q.options.map((o) => (
                  <label key={o.id} className={answers[q.id] === o.id ? "is-on" : ""}>
                    <input type="radio" name={"q-" + q.id} checked={answers[q.id] === o.id} onChange={() => setAnswers((a) => ({ ...a, [q.id]: o.id }))} />
                    <span>{o.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          {plan.notes.map((n) => <p className="st-note" key={n}>{n}</p>)}
        </section>
      )}

            {(type.measure?.length ?? 0) > 0 && (
        <section className="pj-measure" aria-labelledby="pj-m">
          <h2 id="pj-m">מה למדוד או לברר לפני שקונים</h2>
          <p className="pj-fine">הכמויות תלויות בבית, במכשיר או במשק הבית שלכם, ולכן אנחנו לא מנחשים אותן.</p>
          <ul>{type.measure!.map((m) => <li key={m.label}><b>{m.label}.</b> {m.why}</li>)}</ul>
        </section>
      )}
      {type.id === "garden-irrigation" && <IrrigationCalc />}
      {type.professional && (
        <section className="pj-pro" aria-labelledby="pj-p">
          <h2 id="pj-p">מתי לא לעשות לבד</h2>
          <p><b>{type.professional.when}.</b> {type.professional.note}</p>
        </section>
      )}
<section className="pj-sec" aria-labelledby="pj-l">
        <h2 id="pj-l">רשימת הציוד</h2>
        <ul className="pj-lines">
          {lines.map((l) => {
            const chosen = activeOffer(l, nowMs);
            const off = l.removed || l.have;
            const counts = !off && l.status !== "in_box";
            return (
              <li key={l.id} className={"pj-line" + (off ? " is-off" : "")}>
                <div className="pj-line-top">
                  <div>
                    <span className={"pj-chip is-" + l.status}>{STATUS[l.status]}</span>
                    <h3>{l.label}</h3>
                    {l.id !== "main" && <p className="pj-why">{plan.items.find((i) => i.id === l.id)?.why}</p>}
                  </div>
                  {l.status !== "in_box" && (
                    <div className="pj-ctl">
                      <div className="pj-qty" role="group" aria-label={"כמות: " + l.label}>
                        <button type="button" onClick={() => setQty(l.id, l.qty - 1)} aria-label="פחות" disabled={l.qty <= 0}>−</button>
                        <output aria-live="polite">{l.qty}</output>
                        <button type="button" onClick={() => setQty(l.id, l.qty + 1)} aria-label="יותר">+</button>
                      </div>
                      <label className="pj-check"><input type="checkbox" checked={!!l.have} onChange={() => toggle("have", l.id)} /> יש לי כבר</label>
                      {l.status !== "required" && <label className="pj-check"><input type="checkbox" checked={!!l.removed} onChange={() => toggle("removed", l.id)} /> לא צריך</label>}
                    </div>
                  )}
                </div>
                {counts && (
                  l.offers.length > 0 ? (
                    <>{l.offers.some((x) => x.provider === "ksp") && <p className="pj-meta">הצעות KSP: המחיר הוא המחיר ש־KSP פרסמה והוא נשמר אצלנו, לא נבדק מולה בזמן אמת. הקישור הוא קישור שותפים והרכישה אצל KSP.</p>}
                    <ul className="pj-offers">
                      {l.offers.map((o) => {
                        const unit = usablePrice(o, nowMs);
                        const v = o.verification;
                        const pick = chosen?.offer.id === o.id;
                        return (
                          <li key={o.id} className={pick ? "is-pick" : ""}>
                            <label>
                              <input type="radio" name={"o-" + l.id} checked={pick} onChange={() => set({ chosen: { ...state.chosen, [l.id]: o.id } })} />
                              <span className="pj-otitle">{o.title.slice(0, 110)}</span>
                            </label>
                            <span className="pj-price">{unit !== null ? money(unit) : "אין מחיר עדכני"}</span>
                            <span className="pj-meta">{unit !== null ? (o.provider === "ksp" ? ksp(o.observedAt) : age(o.observedAt, nowMs)) : "המחיר לא נבדק לאחרונה ולכן אינו מוצג"} · מפרט: {VERIFY[v?.spec ?? "unknown"]} · התאמה: {VERIFY[v?.compat ?? "unknown"]}</span>
                            {o.provider !== "ksp" && <a className="pj-check" href={withHandoff("/check?id=" + o.id, { from: "project", ret: "/project/" + type.id + (query ? "?" + query : ""), budget: state.budget, project: type.id })}>בדקו אם המחיר משתלם</a>}{pick && (o.provider === "ksp" ? <a className="pj-buy" href={"/go/ksp/" + o.id.slice(4) + "?source=catalog&placement=project"} target="_blank" rel="sponsored noopener">לרכישה ב־KSP</a> : <a className="pj-buy" href={"/go/" + o.id + "?source=catalog&placement=plan"} target="_blank" rel="sponsored noopener noreferrer">לרכישה ב־AliExpress</a>)}
                          </li>
                        );
                      })}
                    </ul></>
                  ) : (
                    <p className="pj-none">אין כרגע הצעת רכישה מאומתת לרכיב הזה.{plan.items.find((i) => i.id === l.id)?.search ? ` מה לחפש: ${plan.items.find((i) => i.id === l.id)!.search}.` : ""}</p>
                  )
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <aside className="pj-sum" aria-labelledby="pj-s">
        <h2 id="pj-s">עלות</h2>
        <label className="pj-budget">תקציב (₪, לא חובה)
          <input inputMode="numeric" value={budgetText} onChange={(e) => onBudget(e.target.value)} placeholder="למשל 2000" />
        </label>
        <p className="pj-total">
          {basket.incomplete ? "סכום ידוע עד כה: " : "סה״כ: "}<strong>{money(basket.knownTotal)}</strong>
        </p>
        {basket.incomplete && <p className="st-note">הסכום חלקי: חסר מחיר עדכני ל־{basket.unknownLines.length} רכיבים ({basket.unknownLines.map((id) => lines.find((l) => l.id === id)?.label).filter(Boolean).join(", ")}). משלוח ומיסוי לא כלולים.</p>}
        {!basket.incomplete && <p className="st-note">משלוח ומיסוי יבוא לא כלולים בסכום.</p>}
        <div className="pj-tax">
          <label className="pj-budget">עלות משלוח (₪), אם ידועה
            <input inputMode="decimal" value={shipText} onChange={(e) => setShipText(e.target.value)} placeholder="הספק לא מוסר. הזינו 0 אם המשלוח חינם" />
          </label>
          {!basket.incomplete && basket.knownTotal > 0 ? (() => {
            const ship = shipText.trim() === "" ? null : Number(shipText.replace(",", "."));
            const c = calculateBasketCost({ unitPriceILS: basket.knownTotal, quantity: 1, discountILS: 0, otherGoodsILS: 0, shippingILS: ship !== null && Number.isFinite(ship) ? ship : null, insuranceILS: ship === null ? null : 0, handlingILS: ship === null ? null : 0, usdIlsRate: usdIls }, IMPORT_TAX);
            return (<>
              <p className="st-note" role="status">{c.estimatedTotalILS !== null ? <>אומדן כולל משלוח ומיסוי: <strong>{money(c.estimatedTotalILS)}</strong>. </> : c.knownSubtotalILS !== null && ship !== null ? <>סכום ידוע כולל משלוח: {money(c.knownSubtotalILS)}. </> : null}{c.message}</p>
              <p className="st-note">החישוב מניח משלוח אחד ממוכר אחד. אם תזמינו ממוכרים שונים, כל משלוח נבחן בנפרד.</p>
            </>);
          })() : <p className="st-note">אומדן מיסוי יוצג כשלכל הרכיבים הנדרשים יש מחיר עדכני.</p>}
        </div>
        {basket.overBudget !== null && basket.overBudget > 0 && <p className="pj-warn">מעל התקציב ב־{money(basket.overBudget)} (לפי המחירים הידועים).</p>}
        {basket.overBudget !== null && basket.overBudget <= 0 && !basket.incomplete && <p className="pj-ok">בתוך התקציב.</p>}
        {trim && (
          <div className="pj-trim">
            {trim.removeIds.length > 0
              ? <p>{trim.fits ? "כדי להיכנס לתקציב אפשר לוותר על: " : "גם בלי ויתור על אופציונלי ומומלץ לא נכנסים לתקציב. אפשר לוותר על: "}{trim.removeIds.map((id) => lines.find((l) => l.id === id)?.label).join(", ")}.</p>
              : <p>רכיבי החובה לבדם חורגים מהתקציב.</p>}
            {trim.removeIds.length > 0 && <button type="button" onClick={() => set({ removed: [...new Set([...state.removed, ...trim.removeIds])] })}>החל ויתור</button>}
          </div>
        )}
        <div className="pj-share">
          <button type="button" onClick={share}>{copied ? "הקישור הועתק" : "שמירה ושיתוף"}</button>
          <input readOnly value={shareUrl} aria-label="קישור לפרויקט" onFocus={(e) => e.currentTarget.select()} />
          <p className="st-note">הפרויקט נשמר בקישור עצמו. אין הרשמה ואין מידע אישי.</p>
        </div>
        <p className="st-note">קישורי הרכישה הם קישורי שותפים: ייתכן שנקבל עמלה, והיא לא משפיעה על הבחירה. מחיר מוצג רק אם הספק החזיר אותו בשקלים ב־30 השעות האחרונות.</p>
      </aside>
    </div>
  );
}
