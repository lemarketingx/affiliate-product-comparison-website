import { Illustration } from "../illustrations";
import { HandoffBar } from "../handoff-bar";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicShell } from "../public-shell";
import { ViewBeacon } from "../view-beacon";
import { getFitData } from "../../lib/fit/server";
import { coverage, resultsFor, SEO_MIN_PRODUCTS, seoIndex, type FitSort, type Store } from "../../lib/fit/listing";
import { ACCESSORY_KINDS, DEVICE_TYPES, FIT_BRANDS, FIT_MODELS, findModel, isKind, KIND_BY_SLUG, modelKey, modelLabel, modelsOf, type KindSlug } from "../../lib/fit/reference";
import { collectionJsonLd, faqJsonLd, FIT_NAME, kindPath, modelFaq, modelIntro, modelPath } from "../../lib/fit/content";
import { breadcrumbJsonLd, jsonLdString } from "../../lib/seo/structured-data";
import { siteOrigin } from "../../lib/site-url";
import { FitCard, FitControls, FitFaq, FitNote, kindChips, ManufacturerRefs, SimilarVariants, brandName } from "./fit-ui";
import { FitBeacon, FitFinder } from "./finder";
import "./fit.css";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
export function parseView(sp: SP) {
  const sort = one(sp.sort);
  const store = one(sp.store);
  return {
    sort: (sort === "price_asc" || sort === "price_desc" ? sort : "match") as FitSort,
    store: (store === "aliexpress" || store === "ksp" ? store : null) as Store | null,
    kind: one(sp.kind) && isKind(one(sp.kind)!) ? (one(sp.kind) as KindSlug) : null,
  };
}

export async function modelMetadata(brand: string, slug: string, kind: KindSlug | null): Promise<Metadata> {
  const m = findModel(brand, slug);
  if (!m) return {};
  const data = await getFitData();
  const c = coverage(data.listings).get(modelKey(m))!;
  const k = kind ? KIND_BY_SLUG.get(kind)! : null;
  const title = `${k ? k.plural : "אביזרים"} ל־${modelLabel(m)}: מה באמת מתאים | ${FIT_NAME}`;
  return {
    title,
    description: modelIntro(m, c, kind).slice(0, 155),
    alternates: { canonical: kind ? kindPath(m, kind) : modelPath(m) },
    // No thin or duplicate pages: the same rule as the sitemap (lib/fit/listing.ts seoIndex).
    robots: seoIndex(data.listings).has(modelKey(m) + (k ? "|" + k.slug : "")) ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: { title, locale: "he_IL", type: "website" },
  };
}

export async function ModelView({ brand, slug, kindPage, sp }: { brand: string; slug: string; kindPage: KindSlug | null; sp: SP }) {
  const m = findModel(brand, slug);
  if (!m) notFound();
  const view = parseView(sp);
  const kind = kindPage ?? view.kind;
  const data = await getFitData();
  const key = modelKey(m);
  const cov = coverage(data.listings);
  const c = cov.get(key)!;
  // A kind page with nothing that fits is not a page.
  if (kindPage && !(c.kinds[kindPage] ?? 0)) notFound();
  const results = resultsFor(data.listings, key, { kind, store: view.store, sort: view.sort });
  const k = kind ? KIND_BY_SLUG.get(kind)! : null;
  const name = modelLabel(m);
  const base = kindPage ? kindPath(m, kindPage) : modelPath(m);
  const origin = siteOrigin();
  const retQs = new URLSearchParams();
  if (!kindPage && view.kind) retQs.set("kind", view.kind);
  if (view.store) retQs.set("store", view.store);
  if (view.sort !== "match") retQs.set("sort", view.sort);
  const returnPath = base + (retQs.size ? "?" + retQs.toString() : "");
  const faq = modelFaq(m, c);
  const crumbs = [{ name: "בית", path: "/" }, { name: FIT_NAME, path: "/fit" }, { name: brandName(m.brand), path: "/fit/" + m.brand }, { name: m.name, path: modelPath(m) },
    ...(kindPage ? [{ name: KIND_BY_SLUG.get(kindPage)!.plural, path: base }] : [])];
  const indexed = seoIndex(data.listings);
  const kindPages = kindChips(c).filter((x) => indexed.has(modelKey(m) + "|" + x.slug)).map((x) => ({ name: `${x.label} ל־${name}`, path: kindPath(m, x.slug) }));
  const storeCounts = (["aliexpress", "ksp"] as Store[]).map((s) => ({ slug: s, n: c.stores[s] ?? 0 })).filter((s) => s.n > 0);
  // With no products here, any sibling that has products is a useful next step; otherwise only substantial ones.
  const siblings = modelsOf(m.brand).filter((x) => x.slug !== m.slug).map((x) => ({ x, n: cov.get(modelKey(x))!.total }))
    .filter((s) => s.n >= (c.total ? SEO_MIN_PRODUCTS : 1)).sort((a, b) => b.n - a.n).slice(0, 12);
  const SIBLINGS = siblings.length > 0 ? <nav className="fit-links" aria-label={"דגמים נוספים של " + brandName(m.brand)}><h2>דגמים נוספים של {brandName(m.brand)}</h2><ul>{siblings.map(({ x, n }) => <li key={x.slug}><Link href={modelPath(x)}>{brandName(x.brand)} {x.name} <small>{n}</small></Link></li>)}</ul></nav> : null;
  const h1 = `${k ? k.plural : "אביזרים"} ל־${name}`;
  return (
    <PublicShell><main id="main" className="fit-page" dir="rtl">
      <ViewBeacon page={"/go/fit/" + brand + "/" + slug} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString([
        breadcrumbJsonLd(origin, crumbs),
        collectionJsonLd(origin, base, h1, modelIntro(m, c, kind), kindPages),
        faqJsonLd(faq),
      ]) }} />
      <HandoffBar sp={sp} />
      <nav className="bl-crumbs fit-crumbs" aria-label="מיקום באתר">{crumbs.map((x, i) => i < crumbs.length - 1
        ? <span key={x.path}><Link href={x.path}>{x.name}</Link><span aria-hidden="true">/</span></span>
        : <span key={x.path} aria-current="page">{x.name}</span>)}</nav>
      <header className="fit-model-head">
        <div>
          <h1 dir="auto">{h1}</h1>
          <p>{modelIntro(m, c, kind)}</p>
        </div>
      </header>
      {/* The visitor is already on their model: the switcher stays closed so the parts come first.
          With nothing to show, switching is the next step, so it opens. */}
      <details className="fit-switch" open={!results.length}>
        <summary>החליפו דגם או סוג אביזר</summary>
        <FitFinder compact
          devices={DEVICE_TYPES.map((d) => ({ slug: d.slug, label: d.label }))}
          brands={FIT_BRANDS.map((b) => ({ slug: b.slug, name: b.name }))}
          models={FIT_MODELS.map((x) => ({ key: modelKey(x), brand: x.brand, name: x.name, n: cov.get(modelKey(x))?.total ?? 0 }))}
          kinds={ACCESSORY_KINDS.map((x) => ({ slug: x.slug, label: x.label }))}
          initial={{ brand: m.brand, model: key, kind: kind ?? "" }} />
      </details>
      <FitBeacon event={results.length ? "search" : "no_results"} model={key} kind={kind ?? undefined} />
      {!data.available && <p className="fit-empty" role="status">נתוני ההתאמה אינם זמינים כרגע. נסו שוב בעוד כמה דקות.</p>}
      {c.total > 0 && <FitControls base={base} kind={kindPage ? null : kind} store={view.store} sort={view.sort}
        kinds={kindPage ? [] : kindChips(c)} stores={storeCounts} />}
      <section aria-label="מוצרים מתאימים" className="fit-results">
        {results.length ? results.map((r, i) => <FitCard key={r.listing.store + r.listing.id} r={r} model={key} kind={kind} eager={i < 2} ret={returnPath} />)
          : data.available && <div className="fit-empty">
            <Illustration name="fit" />
            <h2>עדיין אין כאן {k ? k.plural : "אביזרים"} שמתאימים ל־{name}</h2>
            <p>אנחנו מציגים רק מוצר שהמוכר או היצרן מציינים בו את הדגם המדויק, כדי שלא תקנו חלק שלא מתאים. {kind && c.total > 0 ? <Link href={modelPath(m)}>לכל האביזרים ל־{name}</Link> : "בדקו שהדגם נכון (המדבקה בתחתית הרובוט), או בחרו דגם קרוב מהרשימה למטה."}</p>
          </div>}
      </section>
      {c.total === 0 && SIBLINGS}
      <ManufacturerRefs model={m} />
      <SimilarVariants model={m} />
      {kindPages.length > 0 && !kindPage && <nav className="fit-links" aria-label="לפי סוג אביזר"><h2>לפי סוג אביזר</h2><ul>{kindPages.map((p) => <li key={p.path}><Link href={p.path}>{p.name}</Link></li>)}</ul></nav>}
      {c.total > 0 && SIBLINGS}
      <FitFaq faq={faq} />
      <FitNote />
    </main></PublicShell>
  );
}

export const allModelParams = () => FIT_MODELS.map((m) => ({ brand: m.brand, model: m.slug }));
