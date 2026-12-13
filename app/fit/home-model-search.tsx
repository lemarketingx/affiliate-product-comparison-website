"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useEffect, useState, type KeyboardEvent } from "react";
import { previewProductHref, previewQuery, type SearchPreviewProduct } from "../../lib/dealpilot/search-preview";
import { searchFitModels, type FitSearchOption } from "../../lib/fit/model-query";

type Preview = { query: string; products: SearchPreviewProduct[]; failed?: boolean };
type Option = { key: string; href: string; label: string; detail?: string; sponsored?: boolean };

export function HomeModelSearch({ models }: { models: FitSearchOption[] }) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [preview, setPreview] = useState<Preview>();
  const term = previewQuery(query);
  const requestTerm = focused && !composing ? term : "";

  useEffect(() => {
    if (!requestTerm) return;
    let expired = false;
    const controller = new AbortController();
    const debounce = window.setTimeout(async () => {
      const timeout = window.setTimeout(() => {
        if (expired) return;
        setPreview({ query: requestTerm, products: [], failed: true });
        controller.abort();
      }, 3000);
      try {
        const r = await fetch("/api/search/suggestions?" + new URLSearchParams({ q: requestTerm }), { signal: controller.signal });
        if (!r.ok) throw new Error("Preview unavailable");
        const data: { products: SearchPreviewProduct[] } = await r.json();
        if (!expired && !controller.signal.aborted) setPreview({ query: requestTerm, products: data.products });
      } catch {
        if (!expired && !controller.signal.aborted) setPreview({ query: requestTerm, products: [], failed: true });
      } finally { window.clearTimeout(timeout); }
    }, 220);
    return () => { expired = true; window.clearTimeout(debounce); controller.abort(); };
  }, [requestTerm]);

  const result = term && preview?.query === term ? preview : undefined;
  const products: Option[] = (result?.products ?? []).map((item) => ({
    key: item.provider + "-" + item.id, href: previewProductHref(item), label: item.title,
    detail: item.provider === "ksp" ? "פתיחה ב־KSP" : "AliExpress",
    sponsored: item.provider === "ksp",
  }));
  const matches: Option[] = searchFitModels(models, query).slice(0, products.length ? 2 : 4).map(({ model }) =>
    ({ key: "fit-" + model.key.replaceAll("/", "-"), href: "/fit/" + model.key, label: model.label, detail: "אביזרים לדגם" }));
  const full: Option[] = term ? [{ key: "all", href: "/search?" + new URLSearchParams({ q: term }), label: "לכל תוצאות החיפוש" }] : [];
  const options = [...products, ...matches, ...full];
  const open = focused && !composing && options.length > 0;
  const current = open ? options.find((option) => option.key === active) : undefined;
  const activeId = current?.key;
  useEffect(() => {
    if (!activeId) return;
    const item = document.getElementById("fit-home-option-" + activeId);
    const panel = item?.closest(".fit-home-suggestions");
    if (!item || !panel) return;
    const itemBox = item.getBoundingClientRect();
    const panelBox = panel.getBoundingClientRect();
    if (itemBox.bottom > panelBox.bottom) panel.scrollTop += itemBox.bottom - panelBox.bottom;
    else if (itemBox.top < panelBox.top) panel.scrollTop -= panelBox.top - itemBox.top;
  }, [activeId]);
  const status = !open || !term ? "" : !result ? "מחפשים מוצרים…" : result.failed
    ? "תצוגה מקדימה לא זמינה. החיפוש המלא עדיין זמין."
    : products.length ? "מוצרים מהקטלוג" : "לא נמצאו מוצרים בתצוגה המקדימה.";

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (composing || event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && current) {
      event.preventDefault();
      window.location.assign(current.href);
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setFocused(false);
      setActive(null);
      return;
    }
    if (!options.length || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    setFocused(true);
    const i = options.findIndex((option) => option.key === active);
    const next = options[event.key === "ArrowDown" ? (i + 1) % options.length : i <= 0 ? options.length - 1 : i - 1];
    setActive(next.key);
  }

  return <form className="fit-home-search" action="/search" method="get" role="search" aria-label="חיפוש מוצרים">
    <div className="fit-home-searchbar">
      <Search size={21} aria-hidden="true" />
      <input name="q" id="fit-home-query" type="search" role="combobox" dir="auto" autoComplete="off"
        placeholder="חיפוש בכל המוצרים" aria-label="חיפוש בכל המוצרים"
        aria-autocomplete="list" aria-expanded={open} aria-controls="fit-home-suggestions"
        aria-activedescendant={activeId ? "fit-home-option-" + activeId : undefined}
        maxLength={80} required value={query}
        onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)}
        onChange={(e) => { setQuery(e.target.value); setFocused(true); setActive(null); }}
        onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); setActive(null); }} onKeyDown={handleKey} />
      <button type="submit">חיפוש</button>
    </div>
    <div className="fit-home-suggestions" hidden={!open}>
      <p className="fit-home-suggestions-status" role="status" aria-atomic="true" hidden={!status}>{status}</p>
      <div id="fit-home-suggestions" role="listbox" aria-label="תוצאות מקדימות לחיפוש">
        {options.map((option) => <Link prefetch={false} href={option.href} key={option.key} id={"fit-home-option-" + option.key}
          rel={option.sponsored ? "sponsored" : undefined}
          role="option" aria-selected={active === option.key} tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}>
          <bdi>{option.label}</bdi>{option.detail && <small>{option.detail}</small>}
        </Link>)}
      </div>
    </div>
  </form>;
}
