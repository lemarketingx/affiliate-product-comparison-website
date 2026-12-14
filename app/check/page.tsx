import Link from "next/link";
import type { Metadata } from "next";
import { Search } from "lucide-react";
import { PublicShell } from "../public-shell";
import { Illustration } from "../illustrations";
import { PriceHistoryChart } from "../price-history";
import { getCatalog, type CatalogItem } from "../../lib/aliexpress/catalog";
import { validAffiliateUrl } from "../../lib/aliexpress/catalog-build";
import { identifyListedBrand } from "../../lib/dealpilot/brands";
import { listingProductType, productDisplayTitle } from "../../lib/dealpilot/product-titles";
import { purchaseChecks } from "../../lib/dealpilot/purchase-check";
import { formatMoney } from "../../lib/dealpilot/urls";
import { getUsdRate } from "../../lib/dealpilot/fx";
import { IMPORT_TAX } from "../../lib/preflight/import-tax";
import { estimateIsraelTotal } from "../../lib/preflight/tax-estimate";
import { freshnessLabel, priceHistorySeries } from "../../lib/catalog-store/price-view";
import { storedPriceHistory } from "../../lib/catalog-store/server";
import { judgePrice, productIdFromLink } from "../../lib/tachles/check";
import { TrackBeacon } from "../track-beacon";
import { HandoffBar } from "../handoff-bar";
import { parseHandoff, withHandoff } from "../../lib/tachles/handoff";
import "../start/start.css";
import "./check.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "בדקו לי מוצר | תכל׳ס CHECK",
  description: "האם המחיר משתלם? היסטוריית מחיר שמדדנו, עלויות נוספות וחלופות. בלי להזין מחיר מחנות אחרת.",
  alternates: { canonical: "/check" },
  robots: { index: false, follow: true },
};

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim().slice(0, 300) : "");
const words = (s: string) => s.toLowerCase().split(/\s+/).filter((w) => w.length > 1);

function search(items: CatalogItem[], q: string) {
  const ws = words(q);
  if (!ws.length) return [];
  return items.filter((i) => { const t = i.title.toLowerCase(); return ws.every((w) => t.includes(w)); })
    .sort((a, b) => (b.orders ?? 0) - (a.orders ?? 0)).slice(0, 8);
}

const VERDICT_CLASS: Record<string, string> = { at_low: "good", near_low: "good", typical: "mid", above_typical: "warn", insufficient_data: "none", no_current_price: "none" };

export default async function Check({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const h = parseHandoff(sp);
  const q = one(sp.q);
  const linkId = q ? productIdFromLink(q) : null;
  const id = /^\d{4,24}$/.test(one(sp.id)) ? one(sp.id) : linkId;
  const snapshot = q || id ? await getCatalog() : null;
  const items = snapshot?.items ?? [];
  const product = id ? items.find((i) => i.id === id) ?? null : null;
  const results = !id && q && snapshot ? search(items, q) : [];

  let body: React.ReactNode = null;
  if (product) body = await Report({ p: product, items, store: snapshot?.source === "store", h });
  else if (id) body = (
    <section className="ck-card" aria-live="polite"><Illustration name="price" /><h2>המוצר אינו בקטלוג שלנו</h2>
      <p>לא נמצא מוצר עם המזהה הזה, ולכן אין לנו היסטוריית מחיר לשפוט לפיה. אנחנו לא פונים לספק בכל בדיקה. נסו לחפש לפי שם או דגם.</p></section>);
  else if (q && !results.length) body = (
    <section className="ck-card" aria-live="polite"><Illustration name="nomatch" /><h2>לא מצאנו מוצר כזה בקטלוג</h2>
      <p>נסו שם קצר יותר, דגם, או הדביקו קישור מוצר של AliExpress. אם המוצר לא בקטלוג אין לנו נתונים עליו, ואנחנו לא מנחשים.</p></section>);
  else if (results.length) body = (
    <section aria-labelledby="ck-res"><h2 id="ck-res" className="ck-h">בחרו את המוצר שהתכוונתם אליו</h2>
      <ul className="ck-results">{results.map((r) => (
        <li key={r.id}><Link href={withHandoff("/check?id=" + r.id, h)}>
          <span className="ck-rt" dir="auto">{productDisplayTitle(r.title, identifyListedBrand(r)?.name ?? null)}</span>
          <span className="ck-rp" dir="ltr">{r.priceStatus === "current" && r.price && r.currency ? formatMoney(r.price, r.currency) : "אין מחיר עדכני"}</span>
        </Link></li>))}</ul></section>);

  return (
    <PublicShell>
      <main id="main" className="st-wrap ck">
        <header className="st-hero">
          <p className="st-kicker">תכל׳ס CHECK · בדקו לי מוצר</p>
          <h1>האם זה מחיר טוב?</h1>
          <p className="st-lead">חפשו מוצר או הדביקו קישור. נשווה למחירים שמדדנו בעצמנו, בלי שתצטרכו להזין מחיר מחנות אחרת.</p>
          <form className="st-form" action="/check" role="search">
            <label className="st-sr" htmlFor="ck-q">מוצר או קישור</label>
            <input id="ck-q" name="q" defaultValue={q} placeholder="שם מוצר, דגם או קישור AliExpress" autoComplete="off" />
            <button type="submit"><Search size={18} aria-hidden="true" /> בדקו</button>
          </form>
        </header>
        <HandoffBar sp={sp} />
        {(q || id) && <TrackBeacon engine="check" event="check_started" />}
        {product && <TrackBeacon engine="check" event="check_completed" />}
        {body}
        <p className="ck-fine">ההשוואה מבוססת רק על בדיקות המחיר שלנו מול AliExpress. היא אינה מכסה חנויות אחרות, משלוח או מבצעים עתידיים. קישורי הרכישה הם קישורי שותפים: רכישה דרכם עשויה לזכות אותנו בעמלה, בלי תוספת עלות לכם.</p>
      </main>
    </PublicShell>
  );
}

async function Report({ p, items, store, h }: { p: CatalogItem; items: CatalogItem[]; store: boolean; h: ReturnType<typeof parseHandoff> }) {
  const brand = identifyListedBrand(p);
  const title = productDisplayTitle(p.title, brand?.name ?? null);
  const priced = p.priceStatus !== "stale" && p.priceStatus !== "unknown" && !!p.price && p.currency === "ILS";
  const current = priced ? Number(p.price) : null;
  const history = store && p.price && p.priceStatus === "current"
    ? priceHistorySeries(await storedPriceHistory(p.id), { currency: p.currency, skuId: p.priceFields?.skuId ?? null }) : null;
  const res = judgePrice(history?.currency === "ILS" ? history : null, current);
  const usd = await getUsdRate();
  const total = estimateIsraelTotal(current, usd, IMPORT_TAX);
  const type = listingProductType(p.title);
  const alts = type ? items.filter((x) => x.id !== p.id && x.categorySlug === p.categorySlug && listingProductType(x.title) === type
    && x.priceStatus === "current" && x.currency === "ILS" && x.price).sort((a, b) => Number(a.price) - Number(b.price)).slice(0, 4) : [];
  const checks = purchaseChecks(p.title, type, "import");
  const buy = validAffiliateUrl(p.affiliateUrl, p.productUrl);
  const fresh = freshnessLabel(p.priceObservedAt);
  const money = (n: number) => formatMoney(String(n), "ILS");
  return (
    <div className="ck-report">
      <section className={"ck-verdict is-" + VERDICT_CLASS[res.verdict]} aria-live="polite">
        <p className="st-kicker">{title}</p>
        <h2>{res.headline}</h2>
        <p>{res.detail}</p>
        {res.savingVsMedian !== null && res.savingVsMedian > 0 && res.stats && <p>מתחת לחציון שמדדנו (<bdi dir="ltr">{money(res.stats.median)}</bdi>) ב־<bdi dir="ltr">{money(Math.round(res.savingVsMedian))}</bdi>.</p>}
      </section>
      <section className="ck-card" aria-labelledby="ck-now">
        <h2 id="ck-now">המחיר עכשיו</h2>
        <p className="ck-price" dir="ltr">{current !== null ? money(current) : "אין מחיר עדכני"}</p>
        {current !== null && fresh && <p className="ck-fine">{fresh}</p>}
        {res.stats && <dl className="ck-stats"><div><dt>נמוך בתקופה</dt><dd dir="ltr">{money(res.stats.min)}</dd></div><div><dt>חציון</dt><dd dir="ltr">{money(Math.round(res.stats.median))}</dd></div><div><dt>גבוה בתקופה</dt><dd dir="ltr">{money(res.stats.max)}</dd></div><div><dt>בדיקות</dt><dd>{res.stats.checks} ב־{Math.floor(res.stats.spanDays)} ימים</dd></div></dl>}
      </section>
      {history && <PriceHistoryChart history={history} />}
      <section className="ck-card" aria-labelledby="ck-extra">
        <h2 id="ck-extra">עלויות נוספות</h2>
        <ul className="ck-list">
          <li><b>מסים:</b> {total.label}. {total.note}</li>
          <li><b>משלוח:</b> לא ידוע. הספק לא מחזיר עלות משלוח, ולכן אין מחיר סופי לפני הקופה.</li>
          <li><b>תחזוקה, מנויים ואביזרים:</b> לא ידוע. לא קיבלנו מידע מאומת על זה למוצר הזה.</li>
        </ul>
      </section>
      <section className="ck-card" aria-labelledby="ck-spec">
        <h2 id="ck-spec">מה לבדוק לפני שקונים</h2>
        <ul className="ck-list">{checks.map(([l, t]) => <li key={l}><b>{l}:</b> {t}</li>)}
          <li><b>אחריות ותכולת אריזה:</b> לא ידוע. אין לנו נתון מאומת. בדקו בדף המוכר.</li></ul>
      </section>
      {alts.length > 0 && <section className="ck-card" aria-labelledby="ck-alt">
        <h2 id="ck-alt">חלופות מאותו סוג בקטלוג</h2>
        <p className="ck-fine">אלה מוצרים דומים בסוג, לא בהכרח שווים במפרט. בדקו התאמה לפני החלטה.</p>
        <ul className="ck-results">{alts.map((a) => <li key={a.id}><Link href={withHandoff("/check?id=" + a.id, h)}><span className="ck-rt" dir="auto">{productDisplayTitle(a.title, identifyListedBrand(a)?.name ?? null)}</span><span className="ck-rp" dir="ltr">{money(Number(a.price))}</span></Link></li>)}</ul>
      </section>}
      <div className="ck-actions">
        {buy && <a className="st-cta" href={"/go/" + p.id + "?source=catalog&placement=check"} rel="sponsored noopener noreferrer" target="_blank">לדף המוצר אצל המוכר</a>}
        <Link className="ck-secondary" href={"/products/" + p.id}>דף המוצר המלא</Link>
        <Link className="ck-secondary" href={withHandoff("/home?add=" + encodeURIComponent(title.slice(0, 120)), { from: "check", ret: withHandoff("/check?id=" + p.id, h), budget: h.budget, model: h.model })}>הוספה לבית שלי</Link>
      </div>
    </div>
  );
}
