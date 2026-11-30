"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";

export function ProductBuyBar({ anchorId, href, price }: { anchorId: string; href: string; price: string | null }) {
  const [pastPurchase, setPastPurchase] = useState(false);

  useEffect(() => {
    const link = document.getElementById(anchorId);
    if (!link) return;

    const observer = new IntersectionObserver(([entry]) => {
      setPastPurchase(entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0));
    }, { rootMargin: "-64px 0px 0px" });
    observer.observe(link);
    return () => observer.disconnect();
  }, [anchorId, href]);

  return <aside className="bl-buybar" aria-label="מחיר וקישור רכישה" hidden={!pastPurchase}>
    <span className="sr-buybar-price">
      <strong dir={price ? "ltr" : "rtl"}>{price ?? "בדקו מחיר בחנות"}</strong>
      {price && <small>לפני משלוח · קישור שותפים</small>}
    </span>
    <a className="bl-cta" href={href} rel="sponsored noopener noreferrer" target="_blank">
      להזמנה ב־AliExpress <ExternalLink size={15} aria-hidden="true" />
    </a>
  </aside>;
}
