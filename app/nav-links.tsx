"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { CATALOG_LINKS, PUBLIC_NAV_LINKS } from "../lib/dealpilot/public-navigation";

/** Main navigation: the five things a visitor can want to do, current section marked (aria-current). */
export default function NavLinks({ mobile = false }: { mobile?: boolean }) {
  const path = usePathname() ?? "/";
  return (
    <>
      {PUBLIC_NAV_LINKS.map((l) => {
        const active = l.match.some((m) => path === m || path.startsWith(m + "/"));
        return (
          <Link key={l.href} href={l.href} prefetch={false} aria-current={active ? "page" : undefined}>
            {mobile ? l.mobile : l.label}
          </Link>
        );
      })}
      {mobile && CATALOG_LINKS.map((l) => <Link key={l.href} href={l.href} prefetch={false} className="ds-nav-sub">{l.label}</Link>)}
    </>
  );
}
