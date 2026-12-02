import { breadcrumbJsonLd, jsonLdString } from "../../../lib/seo/structured-data";
import { siteOrigin } from "../../../lib/site-url";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "../../public-shell";
import { GUIDES } from "../../../lib/preflight/guides";
import { visibility } from "../../../lib/preflight/approvals";
import { ClaimList, DraftBanner } from "../../_preflight/claim";

export const dynamic = "force-dynamic";
function find(slug: string) {
  const g = GUIDES.find((g) => g.slug === slug);
  if (!g) return null;
  const v = visibility("guide:" + g.slug);
  return v.visible ? { ...g, status: v.status } : null;
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const g = find((await params).slug);
  if (!g) notFound();
  return { title: g.title + " | DealPilot", description: g.summary, alternates: { canonical: "/guides/" + g.slug }, robots: { index: g.status === "approved", follow: true } };
}
export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = find((await params).slug);
  if (!g) notFound();
  const origin = siteOrigin();
  const path = "/guides/" + g.slug;
  const structured = [{ "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.summary, dateModified: g.updatedAt, mainEntityOfPage: origin + path, author: { "@type": "Organization", name: "DealPilot", url: origin + "/about" } }, breadcrumbJsonLd(origin, [{ name: "בית", path: "/" }, { name: "מדריכים", path: "/guides" }, { name: g.title, path }])];
  const sources = new Map(
    g.sections.flatMap((s) => s.claims).flatMap((c) => (c.source ? [[c.source.url, c.source] as const] : [])),
  );
  return (
    <PublicShell>
      <main id="main" className="fp-wrap">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(structured) }} />
        <article className="fp-prose fp-guide">
          <nav className="fp-crumbs" aria-label="מיקום"><Link href="/guides">קונים חכם מחו״ל</Link><span>/ <span dir="ltr">{g.code}</span></span></nav>
          <span className="fp-kicker">מדריך <span dir="ltr">{g.code}</span> · עודכן {g.updatedAt}</span>
          <h1>{g.title}</h1>
          <p>{g.summary}</p>
          <DraftBanner status={g.status} />
          {g.sections.map((s) => (
            <section key={s.heading}>
              <h2>{s.heading}</h2>
              <ClaimList claims={s.claims} />
            </section>
          ))}
          {(g.slug.startsWith("charger-65w-") || g.slug === "usb-c-cable-fast-charging" || g.slug === "iphone-charger-watts") && <p><Link className="fp-btn" href="/compare/chargers-65w">להשוואת מטעני 65W ומחשבון עלות</Link></p>}
          <h2>מקורות</h2>
          {sources.size ? (
            <ul>
              {[...sources.values()].map((s) => (
                <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> · נבדק {s.checkedAt}</li>
              ))}
            </ul>
          ) : (
            <p>המדריך מבוסס על ידע כללי. טענות שתלויות בישראל מסומנות &quot;נדרש אימות&quot;.</p>
          )}
          <p className="fp-fine">תווית &quot;נדרש אימות&quot; פירושה שלא מצאנו מקור רשמי עדכני לטענה. אל תסתמכו עליה בלי לבדוק.</p>
        </article>
      </main>
    </PublicShell>
  );
}
