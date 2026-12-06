import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getFitData } from "../../lib/fit/server";
import { coverage, SEO_MIN_PRODUCTS } from "../../lib/fit/listing";
import { brandBySlug, FIT_MODELS, modelKey } from "../../lib/fit/reference";
import { FIT_SLOGAN, FIT_TITLE, modelPath } from "../../lib/fit/content";

/* Home entry to TACHLES FIT. The band renders at once; the model shortcuts stream in from the cached FIT data. */
export function HomeFit({ children }: { children?: React.ReactNode }) {
  return (
    <section className="bl-wrap tc-fit" aria-labelledby="tc-fit-title">
      <div className="tc-fit-copy">
        <h2 id="tc-fit-title">{FIT_TITLE}</h2>
        <p className="tc-fit-slogan"><span lang="en" dir="ltr">TACHLES <b>FIT</b></span>{FIT_SLOGAN}</p>
        <p>בוחרים את הדגם המדויק של השואב הרובוטי, ורואים פילטרים, מברשות, מטליות ושקיות שמתאימים לו, עם מקור ההתאמה לכל מוצר.</p>
      </div>
      <div className="tc-fit-act">
        {children}
        <Link href="/fit" className="tc-fit-go">לבחירת הדגם שלי<ArrowLeft size={18} aria-hidden="true" /></Link>
      </div>
    </section>
  );
}

export async function HomeFitChips() {
  const data = await getFitData();
  const cov = coverage(data.listings);
  const top = FIT_MODELS.map((m) => ({ m, n: cov.get(modelKey(m))!.total })).filter((x) => x.n >= SEO_MIN_PRODUCTS).sort((a, b) => b.n - a.n).slice(0, 6);
  if (!top.length) return null;
  return (
    <ul className="tc-fit-models" aria-label="דגמים פופולריים">
      {top.map(({ m }) => <li key={modelKey(m)}><Link href={modelPath(m)} dir="ltr">{brandBySlug(m.brand)?.name} {m.name}</Link></li>)}
    </ul>
  );
}
