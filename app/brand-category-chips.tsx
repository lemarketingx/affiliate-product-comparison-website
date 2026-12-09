import Link from "next/link";
import { TC_CATEGORIES } from "../lib/providers/taxonomy";

/** Category filter for a brand or the brand wall: links only (works without JavaScript), counts from real data. */
export function BrandCategoryChips({ base, active, counts, allLabel = "הכל", label }: {
  base: string; active: string | null; counts: Record<string, number>; allLabel?: string; label: string;
}) {
  const cats = TC_CATEGORIES.filter((c) => (counts[c.slug] ?? 0) > 0);
  if (cats.length === 0) return null;
  const total = cats.reduce((n, c) => n + (counts[c.slug] ?? 0), 0);
  return (
    <nav className="at-cat-chips" aria-label={label}>
      <Link href={base} aria-current={active === null ? "true" : undefined}>{allLabel} <span dir="ltr">{total.toLocaleString("he-IL")}</span></Link>
      {cats.map((c) => (
        <Link key={c.slug} href={base + "?tc=" + c.slug} aria-current={active === c.slug ? "true" : undefined}>
          {c.short} <span dir="ltr">{(counts[c.slug] ?? 0).toLocaleString("he-IL")}</span>
        </Link>
      ))}
    </nav>
  );
}
