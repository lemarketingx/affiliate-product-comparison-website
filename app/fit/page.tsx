import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PublicShell } from "../public-shell";
import { getFitData } from "../../lib/fit/server";
import { coverage, SEO_MIN_PRODUCTS } from "../../lib/fit/listing";
import { ACCESSORY_KINDS, DEVICE_TYPES, FIT_BRANDS, FIT_MODELS, isKind, modelByKey, modelKey, modelsOf } from "../../lib/fit/reference";
import { accessoriesPath, collectionJsonLd, faqJsonLd, FIT_NAME, FIT_SLOGAN, FIT_TITLE, GENERAL_FAQ, modelPath } from "../../lib/fit/content";
import { breadcrumbJsonLd, jsonLdString } from "../../lib/seo/structured-data";
import { siteOrigin } from "../../lib/site-url";
import { FitBeacon, FitFinder, MissingModel } from "./finder";
import { FitFaq, FitNote } from "./fit-ui";
import { BadgeCheck, CircleHelp, CircleSlash } from "lucide-react";
import { fitSearchOptions } from "../../lib/fit/model-search";
import { resolveFitModel, searchFitModels } from "../../lib/fit/model-query";
import "./fit.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: `${FIT_NAME}: ${FIT_TITLE} | אביזרים לשואבים רובוטיים`,
  description: `${FIT_SLOGAN} בוחרים את הדגם המדויק של השואב הרובוטי ומקבלים פילטרים, מברשות, מטליות ושקיות שמתאימים לו, עם מקור ההתאמה לכל מוצר.`,
  alternates: { canonical: "/fit" },
};

type SP = Record<string, string | string[] | undefined>;
export default async function FitPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  // The finder is a plain GET form: a chosen model goes to its own page (one results page per model).
  const query = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const resolved = query ? resolveFitModel(fitSearchOptions, query) : null;
  const picked = typeof sp.model === "string" ? modelByKey(sp.model) : resolved ? modelByKey(resolved.key) : null;
  if (picked) {
    const kind = typeof sp.kind === "string" && isKind(sp.kind) ? sp.kind : null;
    redirect(modelPath(picked) + (kind ? "?kind=" + kind : ""));
  }
  const suggestions = query ? searchFitModels(fitSearchOptions, query).slice(0, 12) : [];
  const data = await getFitData();
  const cov = coverage(data.listings);
  const origin = siteOrigin();
  const live = FIT_BRANDS.map((b) => ({ b, models: modelsOf(b.slug).map((m) => ({ m, n: cov.get(modelKey(m))!.total })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n) }));
  const kindTotals = ACCESSORY_KINDS.map((k) => ({ k, n: FIT_MODELS.reduce((s, m) => s + (cov.get(modelKey(m))!.kinds[k.slug] ?? 0), 0) })).filter((x) => x.n >= SEO_MIN_PRODUCTS);
  const products = new Set(data.listings.filter((l) => l.matches.length).map((l) => l.store + l.id)).size;
  return (
    <PublicShell><main id="main" className="fit-page" dir="rtl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString([
        breadcrumbJsonLd(origin, [{ name: "בית", path: "/" }, { name: FIT_NAME, path: "/fit" }]),
        collectionJsonLd(origin, "/fit", FIT_NAME, FIT_SLOGAN, live.flatMap(({ b, models }) => models.filter((x) => x.n >= SEO_MIN_PRODUCTS).map(({ m }) => ({ name: `אביזרים ל־${b.name} ${m.name}`, path: modelPath(m) })))),
        faqJsonLd(GENERAL_FAQ),
      ]) }} />
      <FitBeacon event="view" />
      {query && <section className="fit-links" aria-label="תוצאות חיפוש דגם">
        <h2>{suggestions.length ? "בחרו את הדגם המדויק" : "לא נמצא דגם בשם הזה"}</h2>
        {suggestions.length ? <ul>{suggestions.map(({ model }) => <li key={model.key}><Link href={"/fit/" + model.key}><bdi>{model.label}</bdi></Link></li>)}</ul>
          : <p>בדקו את שם הדגם, בחרו אותו מהרשימה, או חזרו <Link href="/">לחיפוש בדף הבית</Link>.</p>}
      </section>}
      <section className="fit-hero" aria-labelledby="fit-title">
        <div className="fit-hero-copy">
          <h1 id="fit-title">{FIT_TITLE}</h1>
          <p className="fit-slogan"><span className="fit-name" lang="en" dir="ltr">TACHLES <b>FIT</b></span>{FIT_SLOGAN}</p>
          <p className="fit-lead">בוחרים את הדגם המדויק של השואב הרובוטי, ורואים פילטרים, מברשות, מטליות ושקיות שמתאימים לו. ליד כל מוצר כתוב על מה מבוססת ההתאמה.</p>
          {products > 0 && <p className="fit-count">{products.toLocaleString("he-IL")} מוצרים משויכים ל־{[...cov.values()].filter((c) => c.total > 0).length} דגמים של Roborock, Dreame ו־Xiaomi</p>}
        </div>
        <FitFinder
          devices={DEVICE_TYPES.map((d) => ({ slug: d.slug, label: d.label }))}
          brands={FIT_BRANDS.map((b) => ({ slug: b.slug, name: b.name }))}
          models={FIT_MODELS.map((m) => ({ key: modelKey(m), brand: m.brand, name: m.name, n: cov.get(modelKey(m))?.total ?? 0 }))}
          kinds={ACCESSORY_KINDS.map((k) => ({ slug: k.slug, label: k.label }))}
          initial={{ brand: typeof sp.brand === "string" ? sp.brand : undefined }}
        />
      </section>
      <section className="fit-levels" aria-labelledby="fit-levels-title">
        <h2 id="fit-levels-title">איך אנחנו קובעים התאמה</h2>
        <ul>
          <li><BadgeCheck aria-hidden="true" /><div><strong>התאמה מאומתת</strong><p>מספר חלק מעמוד היצרן, או בדיקה ידנית שלנו.</p></div></li>
          <li><CircleHelp aria-hidden="true" /><div><strong>תואם לפי הצהרת המוכר</strong><p>המוכר מציין את הדגם המדויק בשם המוצר, ולא אימתנו זאת. בדקו התאמה לפני הרכישה.</p></div></li>
          <li><CircleSlash aria-hidden="true" /><div><strong>לא ידוע</strong><p>אין מספיק מידע. מוצר כזה לא מוצג, עד שנבדוק אותו.</p></div></li>
        </ul>
      </section>
      {live.some((x) => x.models.length) && <section className="fit-directory" aria-labelledby="fit-dir-title">
        <h2 id="fit-dir-title">דגמים עם אביזרים מתאימים</h2>
        <div className="fit-dir-grid">{live.filter((x) => x.models.length).map(({ b, models }) => <div key={b.slug}>
          <h3><Link href={"/fit/" + b.slug}>{b.name}</Link></h3>
          <ul>{models.slice(0, 14).map(({ m, n }) => <li key={m.slug}><Link href={modelPath(m)}><span dir="ltr">{m.name}</span><small>{n}</small></Link></li>)}</ul>
        </div>)}</div>
        {kindTotals.length > 0 && <nav className="fit-links" aria-label="לפי סוג אביזר"><h3>לפי סוג אביזר</h3><ul>{kindTotals.map(({ k }) => <li key={k.slug}><Link href={accessoriesPath(k.slug)}>{k.plural} לשואבים רובוטיים</Link></li>)}</ul></nav>}
      </section>}
      <MissingModel />
      <FitFaq faq={GENERAL_FAQ} />
      <FitNote />
    </main></PublicShell>
  );
}
