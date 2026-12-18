import { requireAdmin } from "../../../../lib/dealpilot/auth";
import { storeConfigured } from "../../../../lib/catalog-store/server";
import { fitStats, getFitAdminData, listVerifications, type FitStats } from "../../../../lib/fit/server";
import { coverage, FIT_MIN_ORDERS, SEO_MIN_PRODUCTS, seoIndex, STORE_LABEL, type FitListing } from "../../../../lib/fit/listing";
import { ACCESSORY_KINDS, FIT_BRANDS, FIT_MODELS, KIND_BY_SLUG, MANUFACTURER_RELATIONS, modelByKey, modelKey, modelLabel, modelsOf } from "../../../../lib/fit/reference";
import { modelPath } from "../../../../lib/fit/content";
import { CorrectForm, DecideButtons, DeleteVerification, SyncButton, VerificationForm } from "./actions";
import type { VerificationRow } from "../../../../lib/fit/verification-store";

export const dynamic = "force-dynamic";
const label = (key: string) => { const m = modelByKey(key); return m ? modelLabel(m) : key || "—"; };
const kindLabel = (k: string) => KIND_BY_SLUG.get(k as never)?.label ?? (k || "כל הסוגים");
const LEVEL = { verified: "מאומתת", possible: "לפי הצהרת המוכר" } as const;
const ORIGIN = { original: "מקורי", compatible: "תחליפי", unknown: "לא ידוע" } as const;
const d = (iso: string | null) => iso ? new Intl.DateTimeFormat("he-IL", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" }).format(new Date(iso)) : "—";

function Product({ l }: { l: FitListing }) {
  return (
    <>
      <b>{l.title}</b>
      <div className="dp-muted">
        {STORE_LABEL[l.store]} · <code dir="ltr">{l.id}</code> · {l.kinds.map(kindLabel).join(", ") || "סוג לא זוהה"} · {ORIGIN[l.origin]}
        {l.orders !== null && <> · {l.orders.toLocaleString("he-IL")} הזמנות</>}
      </div>
    </>
  );
}

export default async function FitAdminPage() {
  await requireAdmin();
  const ready = storeConfigured();
  const [data, stats, records] = await Promise.all([
    getFitAdminData(),
    ready ? fitStats(30).catch(() => null) : Promise.resolve(null as FitStats | null),
    // null = the verification functions are not installed in this database yet (migration 20261218100000 pending).
    ready ? listVerifications().catch(() => null) : Promise.resolve(null as VerificationRow[] | null),
  ]);
  const listings = data.listings;
  const cov = coverage(listings);
  const matched = listings.filter((l) => l.matches.length);
  const decidedKey = new Map(data.decisions.map((x) => [x.product_id + "|" + x.model, x.decision]));
  const verifiedPairs = matched.reduce((n, l) => n + l.matches.filter((m) => m.level === "verified").length, 0);
  const possiblePairs = matched.reduce((n, l) => n + l.matches.filter((m) => m.level === "possible").length, 0);
  // Review queue: possible matches nobody decided on, most-ordered first (they get the most clicks).
  const queue = matched
    .filter((l) => l.matches.some((m) => m.level === "possible" && !decidedKey.has(l.id + "|" + m.model)))
    .sort((a, b) => (b.orders ?? 0) - (a.orders ?? 0));
  const unmatched = listings.filter((l) => l.accessory && !l.matches.length).sort((a, b) => b.unresolved.length - a.unresolved.length || (b.orders ?? 0) - (a.orders ?? 0));
  const byId = new Map(listings.map((l) => [l.id, l]));
  const modelOptions = FIT_MODELS.map((m) => ({ value: modelKey(m), label: modelLabel(m) }));
  const kindOptions = ACCESSORY_KINDS.map((k) => ({ value: k.slug, label: k.label }));
  const t = stats?.totals ?? {};
  // A model-page view counts once: "search" when it had products, "no_results" when it had none.
  const searches = (t.search ?? 0) + (t.no_results ?? 0);
  const resultRate = searches ? Math.round((100 * (t.search ?? 0)) / searches) : null;
  const evidenceModels = new Set(MANUFACTURER_RELATIONS.flatMap((r) => r.models.map((m) => r.brand + "/" + m))).size;
  const lastChecked = MANUFACTURER_RELATIONS.map((r) => r.checkedAt).sort().at(-1) ?? "—";
  const refutedPairs = listings.reduce((n, l) => n + l.refuted.length, 0);
  const indexed = seoIndex(listings);
  const seoModels = FIT_MODELS.filter((m) => indexed.has(modelKey(m))).length;

  return (
    <>
      <header className="dp-page-title">
        <div>
          <h1>TACHLES FIT: התאמת אביזרים</h1>
          <p className="dp-muted">
            מנוע התאמה דטרמיניסטי: &quot;תואם לפי הצהרת המוכר&quot; כשהמוכר מציין את הדגם, מאומתת רק עם מספר חלק של היצרן או אישור ידני כאן. סף הזמנות ל־FIT: {FIT_MIN_ORDERS}.
            קליק אינו רכישה; הכנסה מוצגת רק מדוח עמלות מאומת.
          </p>
        </div>
      </header>

      <section className="dp-panel">
        <h2>מצב</h2>
        {!ready && <p>מסד הנתונים לא מוגדר. FIT לא מציג מוצרים.</p>}
        {ready && !data.available && <p>אין גישה לנתוני FIT (ייתכן שהמיגרציה עוד לא הוחלה). העמודים הציבוריים מציגים מצב ריק.</p>}
        <ul className="dp-stat-list">
          <li>מותגים: {FIT_BRANDS.length} · דגמים: {FIT_MODELS.length} · סוגי אביזרים: {ACCESSORY_KINDS.length}</li>
          <li>עם מחיר עדכני (מוצגים לגולשים): {listings.filter((l) => l.matches.length && l.price !== null).length} מתוך {matched.length} מוצרים עם התאמה · השאר ממתינים לבדיקת מחיר</li>
          <li>מוצרים מועמדים: {data.candidates} · מזוהים כאביזר: {listings.filter((l) => l.accessory).length} · עם התאמה לדגם: {matched.length}</li>
          <li>זוגות מוצר–דגם: {verifiedPairs} מאומתים · {possiblePairs} לפי הצהרת המוכר · {queue.length} מוצרים שאפשר לבדוק (לא חובה) · {unmatched.length} אביזרים בלי דגם</li>
          <li>מאגר אסמכתאות של היצרנים: {MANUFACTURER_RELATIONS.length} עמודי אביזר רשמיים · {evidenceModels} מתוך {FIT_MODELS.length} דגמים עם מק״ט רשמי לפחות לאביזר אחד · נבדק לאחרונה {lastChecked}</li>
          <li>התאמות שנפסלו לפי ראיה (החרגת יצרן או דחייה ידנית): {refutedPairs}</li>
          <li>דגמים עם עמוד מאונדקס (≥{SEO_MIN_PRODUCTS} מוצרים): {seoModels}</li>
          <li>נתונים נקראו: {d(data.at)} · סנכרון אוטומטי אחרי ייבוא המוצרים היומי</li>
        </ul>
        <SyncButton disabled={!ready} />
      </section>

      <section className="dp-panel">
        <h2>חיפושים וקליקים (30 יום)</h2>
        {!stats ? <p className="dp-muted">אין נתוני מדידה עדיין.</p> : (
          <>
            <ul className="dp-stat-list">
              <li>כניסות לעמודי FIT: {t.view ?? 0} · חיפושי דגם: {searches} · בלי תוצאות: {t.no_results ?? 0} · שיעור תוצאות: {resultRate === null ? "—" : resultRate + "%"}</li>
              <li>בקשות לדגם שלא ברשימה: {t.missing_model ?? 0} · קליקים לחנות מ־FIT: {stats.clicks}</li>
              <li>הכנסה: אין דוח עמלות מאומת לפי דגם או אביזר, ולכן לא מוצגת.</li>
            </ul>
            <div className="dp-table-wrap"><table className="dp-table">
              <thead><tr><th>דגם</th><th>חיפושים</th><th>בלי תוצאות</th><th>קליקים</th></tr></thead>
              <tbody>{stats.by_model.slice(0, 30).map((r) => <tr key={r.model}><td>{label(r.model)}</td><td>{r.searches ?? 0}</td><td>{r.no_results ?? 0}</td><td>{r.clicks}</td></tr>)}</tbody>
            </table></div>
            <h3>חיפושים בלי תוצאות</h3>
            {stats.no_results.length ? <ul>{stats.no_results.slice(0, 30).map((r) => <li key={r.model + r.kind}>{label(r.model)} · {kindLabel(r.kind)}: {r.n}</li>)}</ul> : <p className="dp-muted">אין.</p>}
            <h3>דגמים שביקשו ואינם ברשימה</h3>
            {stats.missing_models.length ? <ul>{stats.missing_models.slice(0, 30).map((r) => <li key={r.query}><span dir="auto">{r.query}</span>: {r.n}</li>)}</ul> : <p className="dp-muted">אין.</p>}
            <h3>קליקים לפי דגם ואביזר</h3>
            {stats.clicks_by_model_kind.length ? <ul>{stats.clicks_by_model_kind.slice(0, 30).map((r) => <li key={r.model + r.kind}>{label(r.model)} · {kindLabel(r.kind)}: {r.n}</li>)}</ul> : <p className="dp-muted">אין.</p>}
          </>
        )}
      </section>

      <section className="dp-panel">
        <h2>בדיקה ידנית (רשות): התאמות לפי הצהרת המוכר ({queue.length})</h2>
        <p className="dp-muted">אין חובה לעבור על הרשימה. התאמות אלה מוצגות לגולשים עם התווית &quot;תואם לפי הצהרת המוכר: בדקו התאמה לפני הרכישה&quot;. אישור כאן הופך התאמה למאומתת, דחייה מסירה אותה.</p>
        <p className="dp-muted">אישור הופך את ההתאמה למאומתת (ידנית). אשרו רק אחרי בדיקה בעמוד המוכר או מול היצרן. דחייה מסירה את המוצר מעמוד הדגם.</p>
        <div className="dp-table-wrap"><table className="dp-table">
          <thead><tr><th>מוצר</th><th>דגמים</th><th>תיקון</th></tr></thead>
          <tbody>{queue.slice(0, 60).map((l) => (
            <tr key={l.store + l.id}>
              <td><Product l={l} /></td>
              <td>{l.matches.map((m) => (
                <div key={m.model} className="dp-fit-match">
                  <a href={modelPath(modelByKey(m.model)!)} target="_blank" rel="noreferrer">{label(m.model)}</a> · {LEVEL[m.level]}
                  {m.level === "possible" && <DecideButtons productId={l.id} model={m.model} decided={decidedKey.get(l.id + "|" + m.model)} />}
                </div>
              ))}</td>
              <td><CorrectForm productId={l.id} models={modelOptions} kinds={kindOptions} defaultKinds={l.kinds} /></td>
            </tr>
          ))}</tbody>
        </table></div>
        {queue.length > 60 && <p className="dp-muted">מוצגים 60 הראשונים מתוך {queue.length}.</p>}
      </section>

      <section className="dp-panel">
        <h2>אביזרים בלי דגם ({unmatched.length})</h2>
        <p className="dp-muted">זוהו כאביזר לשואב רובוטי, אבל בלי דגם מהרשימה. &quot;אזכורים&quot; הם שמות דגם שהמנוע לא סגר בוודאות (למשל דגם שלא ברשימה או גרסה אחרת).</p>
        <div className="dp-table-wrap"><table className="dp-table">
          <thead><tr><th>מוצר</th><th>אזכורים</th><th>שיוך לדגם</th></tr></thead>
          <tbody>{unmatched.slice(0, 60).map((l) => (
            <tr key={l.store + l.id}>
              <td><Product l={l} /></td>
              <td dir="ltr">{l.unresolved.join(" · ") || "—"}</td>
              <td><CorrectForm productId={l.id} models={modelOptions} kinds={kindOptions} defaultKinds={l.kinds} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>

      <section className="dp-panel">
        <h2>החלטות ידניות ({data.decisions.length})</h2>
        {data.decisions.length ? (
          <div className="dp-table-wrap"><table className="dp-table">
            <thead><tr><th>מוצר</th><th>דגם</th><th>החלטה</th><th></th></tr></thead>
            <tbody>{data.decisions.map((x) => (
              <tr key={x.product_id + x.model}>
                <td>{byId.get(x.product_id)?.title ?? <code dir="ltr">{x.product_id}</code>}</td>
                <td>{label(x.model)}</td>
                <td>{x.decision === "approve" ? "אושר" : "נדחה"}{x.kinds?.length ? " · " + x.kinds.map(kindLabel).join(", ") : ""}{x.origin ? " · " + ORIGIN[x.origin] : ""}{x.note ? " · " + x.note : ""}</td>
                <td><DecideButtons productId={x.product_id} model={x.model} decided={x.decision} /></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <p className="dp-muted">אין עדיין.</p>}
      </section>

      <section className="dp-panel">
        <h2>רשומות אימות מול היצרן ({records?.length ?? 0})</h2>
        <p className="dp-muted">רשימה הופכת ל&quot;מאומתת&quot; רק עם מק&quot;ט יצרן, עמוד רשמי של היצרן, ציטוט, תאריך, וקישור מוכח בין הרשימה לחלק (מק&quot;ט בכותרת או אישור ידני). דמיון שמות, הזמנות ודירוגים לא נחשבים.</p>
        {records === null ? <p className="dp-muted" role="status">הפונקציות לשמירת רשומות אימות טרם הותקנו במסד הנתונים (ממתין לאישור מיגרציה).</p> : (
          <>
            <VerificationForm models={modelOptions} kinds={kindOptions} />
            {records.length ? (
              <div className="dp-table-wrap"><table className="dp-table">
                <thead><tr><th>דגם</th><th>סוג</th><th>רמה</th><th>מק&quot;ט</th><th>מקור</th><th>נבדק</th><th>מוצר</th><th></th></tr></thead>
                <tbody>{records.map((r) => (
                  <tr key={r.id}>
                    <td>{label(r.model)}</td><td>{kindLabel(r.kind)}</td><td>{r.level === "verified" ? "מאומת" : r.level === "possible" ? "אפשרי" : "נדחה"}</td>
                    <td><code dir="ltr">{r.part_number ?? "—"}</code></td>
                    <td>{r.source_url ? <a href={r.source_url} rel="noopener noreferrer nofollow" target="_blank">{r.source_name || "מקור"}</a> : "—"}</td>
                    <td>{r.checked_at ?? "—"}</td>
                    <td>{r.listing_id ? <code dir="ltr">{r.listing_id}</code> : "—"}</td>
                    <td><DeleteVerification id={r.id} /></td>
                  </tr>
                ))}</tbody>
              </table></div>
            ) : <p className="dp-muted">אין עדיין.</p>}
          </>
        )}
      </section>

      <section className="dp-panel">
        <h2>מותגים, דגמים וסוגים</h2>
        <p className="dp-muted">הרשימות מוגדרות בקוד (lib/fit/reference.ts) ונבדקות בטסטים. הוספת מותג, דגם או סוג היא שינוי של שורה אחת שם, בלי שינוי ארכיטקטורה.</p>
        {FIT_BRANDS.map((b) => (
          <details key={b.slug}>
            <summary>{b.name} · {modelsOf(b.slug).length} דגמים · {modelsOf(b.slug).filter((m) => (cov.get(modelKey(m))?.total ?? 0) > 0).length} עם מוצרים</summary>
            <ul>{modelsOf(b.slug).map((m) => { const c = cov.get(modelKey(m))!; return <li key={m.slug}>{m.name}: {c.total} מוצרים ({c.verified} מאומתים, {c.possible} לפי הצהרת המוכר){indexed.has(modelKey(m)) ? " · עמוד מאונדקס" : ""}</li>; })}</ul>
          </details>
        ))}
        <p>סוגים: {ACCESSORY_KINDS.map((k) => k.label).join(" · ")}</p>
      </section>
    </>
  );
}
