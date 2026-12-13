"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

// Provider-neutral navigation: where you buy first, then how you browse.
const LINKS = [
  { href: "/deals", market: "all", label: "הכל", mobile: "כל המוצרים" },
  { href: "/deals?market=il", market: "il", label: "קונים בישראל", mobile: "קונים בישראל" },
  { href: "/deals?market=abroad", market: "abroad", label: "קונים מחו״ל", mobile: "קונים מחו״ל" },
  { href: "/promotions", label: "מבצעים", mobile: "מבצעים" },
  { href: "/categories", label: "קטגוריות", mobile: "כל הקטגוריות" },
  { href: "/brands", label: "מותגים", mobile: "מותגים" },
  { href: "/fit", label: "TACHLES FIT", mobile: "TACHLES FIT: אביזרים לפי דגם", fit: true },
  { href: "/missions", label: "כלי קנייה", mobile: "כלי קנייה ומחשבונים" },
] as const;

/** Main navigation with the current section marked (aria-current). */
export default function NavLinks({ mobile = false, home = false }: { mobile?: boolean; home?: boolean }) {
  const path = usePathname() ?? "/";
  const market = useSearchParams()?.get("market") ?? "all";
  return (
    <>
      {LINKS.map((l) => {
        const base = l.href.split("?")[0];
        const active = "market" in l
          ? path === "/deals" && (market === "il" || market === "abroad" ? market : "all") === l.market
          : path === base || path.startsWith(base + "/") || (base === "/missions" && (path === "/autopilot" || path.startsWith("/compare/")));
        return (
          <Link key={l.href} href={l.href} prefetch={home ? false : undefined} aria-current={active ? "page" : undefined} className={"market" in l && l.market !== "all" ? "is-market is-" + l.market : "fit" in l ? "is-fit" : undefined} lang={"fit" in l && !mobile ? "en" : undefined}>
            {mobile || (home && l.href === "/deals") ? l.mobile : l.label}
          </Link>
        );
      })}
    </>
  );
}
