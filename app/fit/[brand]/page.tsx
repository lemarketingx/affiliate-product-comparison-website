import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "../../public-shell";
import { getFitData } from "../../../lib/fit/server";
import { coverage, SEO_MIN_PRODUCTS } from "../../../lib/fit/listing";
import { ACCESSORY_KINDS, brandBySlug, modelKey, modelsOf } from "../../../lib/fit/reference";
import { collectionJsonLd, FIT_NAME, kindPath, modelPath } from "../../../lib/fit/content";
import { breadcrumbJsonLd, jsonLdString } from "../../../lib/seo/structured-data";
import { siteOrigin } from "../../../lib/site-url";
import { FitNote } from "../fit-ui";
import "../fit.css";

type Props = { params: Promise<{ brand: string }> };
async function load(slug: string) {
  const b = brandBySlug(slug);
  if (!b) return null;
  const cov = coverage((await getFitData()).listings);
  const models = modelsOf(b.slug).map((m) => ({ m, c: cov.get(modelKey(m))! })).filter((x) => x.c.total > 0).sort((x, y) => y.c.total - x.c.total);
  return { b, models };
}
export async function generateMetadata({ params }: Props) {
  const d = await load((await params).brand);
  if (!d) return {};
  return {
    title: `אביזרים לשואבי ${d.b.name}: פילטרים, מברשות ומטליות לפי דגם | ${FIT_NAME}`,
    description: `אביזרים וחלקי חילוף לשואבים הרובוטיים של ${d.b.name}, לפי הדגם המדויק, עם מקור ההתאמה לכל מוצר.`,
    alternates: { canonical: "/fit/" + d.b.slug },
    robots: d.models.some((x) => x.c.total >= SEO_MIN_PRODUCTS) ? { index: true, follow: true } : { index: false, follow: true },
  };
}
export default async function FitBrandPage({ params }: Props) {
  const d = await load((await params).brand);
  if (!d) notFound();
  const origin = siteOrigin();
  const path = "/fit/" + d.b.slug;
  return (
    <PublicShell><main id="main" className="fit-page" dir="rtl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString([
        breadcrumbJsonLd(origin, [{ name: "בית", path: "/" }, { name: FIT_NAME, path: "/fit" }, { name: d.b.name, path }]),
        collectionJsonLd(origin, path, `אביזרים לשואבי ${d.b.name}`, "", d.models.filter((x) => x.c.total >= SEO_MIN_PRODUCTS).map(({ m }) => ({ name: `אביזרים ל־${d.b.name} ${m.name}`, path: modelPath(m) }))),
      ]) }} />
      <nav className="bl-crumbs fit-crumbs" aria-label="מיקום באתר"><Link href="/">בית</Link><span aria-hidden="true">/</span><Link href="/fit">{FIT_NAME}</Link><span aria-hidden="true">/</span><span aria-current="page">{d.b.name}</span></nav>
      <header className="fit-model-head"><div><h1>אביזרים לשואבי {d.b.name}</h1><p>בחרו את הדגם המדויק. מוצגים רק דגמים שמצאנו להם אביזרים לפי הכללים שלנו.</p></div></header>
      {d.models.length ? <ul className="fit-brand-models">{d.models.map(({ m, c }) => <li key={m.slug}>
        <Link href={modelPath(m)} className="fit-brand-model"><strong dir="ltr">{d.b.name} {m.name}</strong><span>{c.total} מוצרים{c.verified ? ` · ${c.verified} מאומתים` : ""}</span></Link>
        <div className="fit-mini-kinds">{ACCESSORY_KINDS.filter((k) => (c.kinds[k.slug] ?? 0) >= SEO_MIN_PRODUCTS).map((k) => <Link key={k.slug} href={kindPath(m, k.slug)}>{k.plural}</Link>)}</div>
      </li>)}</ul> : <p className="fit-empty">עדיין לא מצאנו אביזרים לדגמים של {d.b.name}. <Link href="/fit">לבחירת דגם</Link></p>}
      <FitNote />
    </main></PublicShell>
  );
}
