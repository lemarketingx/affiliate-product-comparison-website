import Link from "next/link";
import { BadgeCheck, CircleHelp, ExternalLink, Info, Store as StoreIcon } from "lucide-react";
import ProductImage from "../product-image";
import { thumbUrl } from "../../lib/dealpilot/thumb";
import { freshnessLabel } from "../../lib/catalog-store/price-view";
import { hebrewGershayim } from "../../lib/providers/text";
import { STORE_LABEL, type FitResult, type FitSort, type Store } from "../../lib/fit/listing";
import { ACCESSORY_KINDS, brandBySlug, KIND_BY_SLUG, relationsFor, type FitModel, type KindSlug } from "../../lib/fit/reference";
import type { Faq } from "../../lib/fit/content";

const ils = (n: number) => "₪" + n.toLocaleString("he-IL", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const ORIGIN: Record<string, string> = { original: "אביזר מקורי של היצרן", compatible: "חלק תואם לפי המוכר, לא אושר כמקורי", unknown: "לא ידוע אם מקורי" };

function MatchBadge({ r }: { r: FitResult }) {
  if (r.match.level === "verified")
    return <span className="fit-badge is-verified"><BadgeCheck size={16} aria-hidden="true" />התאמה מאומתת</span>;
  return <span className="fit-badge is-possible"><CircleHelp size={16} aria-hidden="true" />תואם לפי הצהרת המוכר: בדקו התאמה לפני הרכישה</span>;
}

/** One purchase option. The affiliate link goes through /go (stored link only) and is marked sponsored. */
import { unitPrice } from "../../lib/fit/extras";
import { similarVariants } from "../../lib/fit/extras";
import { modelLabel } from "../../lib/fit/reference";
import { modelPath } from "../../lib/fit/content";
import { withHandoff } from "../../lib/tachles/handoff";

export function FitCard({ r, model, kind, eager = false, ret = null }: { r: FitResult; model: string; kind?: string | null; eager?: boolean; ret?: string | null }) {
  const l = r.listing;
  const href = (l.store === "ksp" ? `/go/ksp/${l.id}` : `/go/${l.id}`) +
    `?placement=fit&model=${encodeURIComponent(model)}${kind ? "&kind=" + kind : ""}`;
  const title = l.store === "ksp" ? hebrewGershayim(l.title) : l.title;
  const img = l.image ? (l.store === "aliexpress" ? thumbUrl(l.image) : l.image) : null;
  const kinds = l.kinds.filter((k) => k !== "maintenance_kit" || l.kinds.length === 1).map((k) => KIND_BY_SLUG.get(k)?.label).filter(Boolean);
  const fresh = freshnessLabel(l.observedAt);
  const unit = unitPrice(l.price, l.title);
  return (
    <article className="fit-card">
      <div className="fit-card-media"><ProductImage src={img} alt="" lazy={!eager} width={360} height={360} label={STORE_LABEL[l.store]} /></div>
      <div className="fit-card-body">
        <MatchBadge r={r} />
        <h3 dir="auto">{title}</h3>
        <p className="fit-evidence"><Info size={14} aria-hidden="true" /><span>{r.match.evidence}{r.match.source && <> · <a href={r.match.source} target="_blank" rel="noopener noreferrer">עמוד היצרן</a></>}{r.match.checkedAt && <> · נבדק {new Date(r.match.checkedAt).toLocaleDateString("he-IL")}</>}</span></p>
        <ul className="fit-facts">
          <li>{ORIGIN[l.origin]}</li>
          {kinds.length > 0 && <li>{l.kinds.includes("maintenance_kit") && l.kinds.length > 1 ? "ערכה: " : ""}{kinds.join(", ")}</li>}
          {l.orders ? <li>{l.orders.toLocaleString("he-IL")} הזמנות לפי החנות</li> : null}
          {l.matches.length > 1 && <li>המוכר מציין {l.matches.length} דגמים</li>}
          {unit && <li>מחיר ליחידה: <bdi dir="ltr">{ils(unit.perUnit)}</bdi> (לפי {unit.qty} יחידות שמצוינות בכותרת; בדקו אצל המוכר)</li>}
          {l.store === "aliexpress" && l.price !== null && <li><a href={withHandoff("/check?id=" + l.id, { from: "fit", ret, model })}>בדקו אם המחיר משתלם</a></li>}
        </ul>
        <div className="fit-card-foot">
          <div className="fit-price">
            {l.price !== null ? <><strong dir="ltr">{ils(l.price)}</strong><small>{l.store === "ksp" ? "מחיר KSP" : fresh ?? "מחיר מהחנות"} · סופי בקופה</small></>
              : <span className="is-none">המחיר בבדיקה חוזרת אצלנו. המחיר העדכני מופיע בחנות.</span>}
          </div>
          <a className="fit-buy" href={href} target="_blank" rel="sponsored noopener" aria-label={`לרכישה ב־${STORE_LABEL[l.store]}: ${title} (נפתח בחלון חדש)`}>
            <StoreIcon size={16} aria-hidden="true" />ל־{STORE_LABEL[l.store]}
          </a>
        </div>
      </div>
    </article>
  );
}

/** Filter and sort controls as plain links (shareable, crawl-safe: the page canonical stays clean). */
export function FitControls({ base, kind, store, sort, kinds, stores }: {
  base: string; kind: KindSlug | null; store: Store | null; sort: FitSort;
  kinds: { slug: KindSlug; label: string; n: number; href?: string }[]; stores: { slug: Store; n: number }[];
}) {
  const q = (o: Partial<{ kind: string | null; store: string | null; sort: string }>) => {
    const p = new URLSearchParams();
    const k = o.kind === undefined ? kind : o.kind, s = o.store === undefined ? store : o.store, so = o.sort ?? sort;
    if (k) p.set("kind", k);
    if (s) p.set("store", s);
    if (so !== "match") p.set("sort", so);
    const qs = p.toString();
    return base + (qs ? "?" + qs : "");
  };
  return (
    <div className="fit-controls">
      <nav aria-label="סוג אביזר" className="fit-chips">
        <Link href={q({ kind: null })} aria-current={!kind ? "true" : undefined} rel="nofollow">הכול</Link>
        {kinds.map((k) => <Link key={k.slug} href={q({ kind: k.slug })} aria-current={kind === k.slug ? "true" : undefined} rel="nofollow">{k.label} <small>{k.n}</small></Link>)}
      </nav>
      <div className="fit-sorts">
        {stores.length > 1 && <nav aria-label="חנות" className="fit-chips is-small">
          <Link href={q({ store: null })} aria-current={!store ? "true" : undefined} rel="nofollow">כל החנויות</Link>
          {stores.map((s) => <Link key={s.slug} href={q({ store: s.slug })} aria-current={store === s.slug ? "true" : undefined} rel="nofollow">{STORE_LABEL[s.slug]} <small>{s.n}</small></Link>)}
        </nav>}
        <nav aria-label="מיון" className="fit-chips is-small">
          {([["match", "לפי התאמה"], ["price_asc", "מחיר: מהנמוך"], ["price_desc", "מחיר: מהגבוה"]] as const).map(([s, label]) =>
            <Link key={s} href={q({ sort: s })} aria-current={sort === s ? "true" : undefined} rel="nofollow">{label}</Link>)}
        </nav>
      </div>
    </div>
  );
}

/** Official manufacturer accessory pages for this model (the reference behind "verified"). */
export function ManufacturerRefs({ model }: { model: FitModel }) {
  const refs = relationsFor(model.brand, model.slug);
  if (!refs.length) return null;
  return (
    <section className="fit-refs" aria-labelledby="fit-refs-title">
      <h2 id="fit-refs-title">מה היצרן אומר</h2>
      <p className="fit-refs-note">חלקים שהיצרן עצמו מוכר לדגם הזה. מודעה שמופיע בה אותו מק״ט מסומנת כהתאמה מאומתת.</p>
      <ul>{refs.map((r) => <li key={r.id}>
        <strong>{r.accessory}</strong>{r.partNumber && <> · מק״ט <span dir="ltr" className="fit-part">{r.partNumber}</span></>}
        <a href={r.source} target="_blank" rel="noopener noreferrer">לעמוד היצרן<ExternalLink size={14} aria-hidden="true" /></a>
        <small>נבדק {new Date(r.checkedAt).toLocaleDateString("he-IL")}</small>
      </li>)}</ul>
    </section>
  );
}

export function FitFaq({ faq }: { faq: Faq[] }) {
  return (
    <section className="fit-faq" aria-labelledby="fit-faq-title">
      <h2 id="fit-faq-title">שאלות נפוצות</h2>
      {faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
    </section>
  );
}

export function FitNote() {
  return <p className="fit-note">אפשר למצוא אביזרים גם בלי מק״ט: כששם הדגם מופיע בכותרת, התוצאה מסומנת ״לפי הצהרת המוכר״. בדקו שהדגם והאפשרות שבחרתם מופיעים בעמוד המוכר לפני התשלום. חלק מהקישורים הם קישורי שותפים, ו״מה שווה״ עשוי לקבל עמלה בלי עלות נוספת לכם. <Link href="/disclosure">גילוי נאות</Link></p>;
}

export const kindChips = (c: { kinds: Partial<Record<KindSlug, number>> }) =>
  ACCESSORY_KINDS.filter((k) => (c.kinds[k.slug] ?? 0) > 0).map((k) => ({ slug: k.slug, label: k.plural, n: c.kinds[k.slug]! }));
export const brandName = (slug: string) => brandBySlug(slug)?.name ?? slug;

/** Close variants of the page's model: a part for one is not automatically a part for another. */
export function SimilarVariants({ model }: { model: FitModel }) {
  const v = similarVariants(model);
  if (!v.length) return null;
  return (
    <section className="fit-variants" aria-labelledby="fit-var-h">
      <h2 id="fit-var-h">גרסאות דומות: אל תתבלבלו</h2>
      <p>לדגמים בעלי שם דומה יש לעיתים אביזרים שונים. בדקו את הדגם המדויק שכתוב על המכשיר.</p>
      <ul>{v.map((x) => <li key={x.slug}><a href={modelPath(x)}>{modelLabel(x)}</a></li>)}</ul>
    </section>
  );
}
