"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { PUBLIC_NAV_LINKS } from "../lib/dealpilot/public-navigation";

/** Main navigation with the current section marked (aria-current). */
export default function NavLinks({ mobile = false }: { mobile?: boolean }) {
  const path = usePathname() ?? "/";
  const market = useSearchParams()?.get("market") ?? "all";
  return (
    <>
      {PUBLIC_NAV_LINKS.map((l) => {
        const base = l.href.split("?")[0];
        const active = "market" in l
          ? path === "/deals" && (market === "il" || market === "abroad" ? market : "all") === l.market
          : path === base || path.startsWith(base + "/") || (base === "/missions" && (path === "/autopilot" || path.startsWith("/compare/")));
        return (
          <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined} className={"market" in l && l.market !== "all" ? "is-market is-" + l.market : "fit" in l ? "is-fit" : undefined} lang={"fit" in l && !mobile ? "en" : undefined}>
            {mobile ? l.mobile : l.label}
          </Link>
        );
      })}
    </>
  );
}
