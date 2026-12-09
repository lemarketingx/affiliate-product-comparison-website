"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition, type MouseEvent } from "react";
import { TC_CATEGORIES } from "../lib/providers/taxonomy";

/**
 * Category filter for a brand or the brand wall. Plain links (works without JavaScript, crawlable),
 * with instant feedback when JavaScript runs: the chosen chip turns active at once and shows a
 * progress mark while the server renders the filtered page, and the grid dims until it arrives.
 */
export function BrandCategoryChips({ base, active, counts, allLabel = "הכל", label }: {
  base: string; active: string | null; counts: Record<string, number>; allLabel?: string; label: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic<string | null, string | null>(active, (_current, next) => next);
  const cats = TC_CATEGORIES.filter((c) => (counts[c.slug] ?? 0) > 0);
  if (cats.length === 0) return null;
  const total = cats.reduce((n, c) => n + (counts[c.slug] ?? 0), 0);

  const go = (slug: string | null, href: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    // Let the browser handle new-tab / modified clicks; skip when already on this filter.
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (slug === active && !pending) return;
    startTransition(() => {
      setShown(slug);
      router.push(href, { scroll: false });
    });
  };
  const chip = (slug: string | null, href: string, text: string, count: number) => (
    <Link key={slug ?? "all"} href={href} onClick={go(slug, href)} aria-current={shown === slug ? "true" : undefined} data-busy={pending && shown === slug ? "true" : undefined}>
      <span className="at-chip-text">{text}</span>
      <span className="at-chip-count" dir="ltr">{count.toLocaleString("he-IL")}</span>
    </Link>
  );
  return (
    <nav className="at-cat-chips" aria-label={label} aria-busy={pending || undefined} data-pending={pending ? "true" : undefined}>
      {chip(null, base, allLabel, total)}
      {cats.map((c) => chip(c.slug, base + "?tc=" + c.slug, c.short, counts[c.slug] ?? 0))}
      <span className="at-chip-status" role="status" aria-live="polite">{pending ? "טוענים את הסינון…" : ""}</span>
    </nav>
  );
}
