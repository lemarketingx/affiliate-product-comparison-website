import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "../../../public-shell";
import { getFitData } from "../../../../lib/fit/server";
import { coverage, SEO_MIN_PRODUCTS } from "../../../../lib/fit/listing";
import { FIT_BRANDS, FIT_MODELS, isKind, KIND_BY_SLUG, modelKey, type KindSlug } from "../../../../lib/fit/reference";
import { accessoriesPath, collectionJsonLd, faqJsonLd, FIT_NAME, GENERAL_FAQ, kindPath, modelPath } from "../../../../lib/fit/content";
import { breadcrumbJsonLd, jsonLdString } from "../../../../lib/seo/structured-data";
import { siteOrigin } from "../../../../lib/site-url";
import { FitFaq, FitNote } from "../../fit-ui";
import "../../fit.css";

type Props = { params: Promise<{ kind: string }> };
async function load(raw: string) {
  const slug = raw.replace(/-/g, "_");
  if (!isKind(slug)) return null;
  const kind = KIND_BY_SLUG.get(slug as KindSlug)!;
  const cov = coverage((await getFitData()).listings);
  const rows = FIT_MODELS.map((m) => ({ m, n: cov.get(modelKey(m))!.kinds[kind.slug] ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  return { kind, rows, total: rows.reduce((s, r) => s + r.n, 0) };
}
export async function generateMetadata({ params }: Props) {
  const d = await load((await params).kind);
  if (!d) return {};
  return {
    title: `${d.kind.plural} לשואבים רובוטיים לפי דגם | ${FIT_NAME}`,
    description: `${d.kind.plural} לשואבים רובוטיים של Roborock, Dreame ו־Xiaomi. בוחרים את הדגם המדויק ורואים מה מתאים לו ועל מה מבוססת ההתאמה.`,
    alternates: { canonical: accessoriesPath(d.kind.slug) },
    robots: d.total >= SEO_MIN_PRODUCTS ? { index: true, follow: true } : { index: false, follow: true },
  };
}
export default async function FitAccessoryPage({ params }: Props) {
  const d = await load((await params).kind);
  if (!d || !d.rows.length) notFound();
  const origin = siteOrigin();
  const path = accessoriesPath(d.kind.slug);
  const name = (m: (typeof d.rows)[number]["m"]) => (FIT_BRANDS.find((b) => b.slug === m.brand)?.name ?? m.brand) + " " + m.name;
  return (
    <PublicShell><main id="main" className="fit-page" dir="rtl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString([
        breadcrumbJsonLd(origin, [{ name: "בית", path: "/" }, { name: FIT_NAME, path: "/fit" }, { name: d.kind.plural, path }]),
        collectionJsonLd(origin, path, `${d.kind.plural} לשואבים רובוטיים`, "", d.rows.filter((r) => r.n >= SEO_MIN_PRODUCTS).map((r) => ({ name: `${d.kind.plural} ל־${name(r.m)}`, path: kindPath(r.m, d.kind.slug) }))),
        faqJsonLd(GENERAL_FAQ),
      ]) }} />
      <nav className="bl-crumbs fit-crumbs" aria-label="מיקום באתר"><Link href="/">בית</Link><span aria-hidden="true">/</span><Link href="/fit">{FIT_NAME}</Link><span aria-hidden="true">/</span><span aria-current="page">{d.kind.plural}</span></nav>
      <header className="fit-model-head"><div><h1>{d.kind.plural} לשואבים רובוטיים</h1><p>{d.total} התאמות ל־{d.rows.length} דגמים. {d.kind.plural} של דגם אחד לא תמיד מתאימים לדגם עם שם דומה, לכן בוחרים לפי הדגם המדויק.</p></div></header>
      <ul className="fit-brand-models">{d.rows.map(({ m, n }) => <li key={modelKey(m)}>
        <Link className="fit-brand-model" href={n >= SEO_MIN_PRODUCTS ? kindPath(m, d.kind.slug) : modelPath(m) + "?kind=" + d.kind.slug}><strong dir="ltr">{name(m)}</strong><span>{n} מוצרים</span></Link>
      </li>)}</ul>
      <FitFaq faq={GENERAL_FAQ} />
      <FitNote />
    </main></PublicShell>
  );
}
