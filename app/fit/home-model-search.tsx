"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { searchFitModels, type FitSearchOption } from "../../lib/fit/model-query";

export function HomeModelSearch({ models }: { models: FitSearchOption[] }) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const matches = searchFitModels(models, query).slice(0, 6).map((x) => x.model);
  const open = focused && matches.length > 0;
  const current = open ? matches[highlight] : undefined;

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") { setFocused(false); setHighlight(-1); return; }
    if (!matches.length || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    setFocused(true);
    setHighlight((i) => event.key === "ArrowDown" ? (i + 1) % matches.length : i <= 0 ? matches.length - 1 : i - 1);
  }

  return <form className="fit-home-search" action="/search" method="get" role="search" aria-label="חיפוש מוצרים"
    onSubmit={(event) => {
      // Enter on ordinary search text uses the entire catalog. Only an explicit
      // suggestion selection enters the model-specific accessory finder.
      if (current) { event.preventDefault(); window.location.assign("/fit/" + current.key); }
    }}>
    <div className="fit-home-searchbar">
      <Search size={21} aria-hidden="true" />
      <input name="q" id="fit-home-query" type="search" role="combobox" dir="auto" autoComplete="off"
        placeholder="חפשו מוצר, מותג או דגם" aria-label="מוצר, מותג או דגם"
        aria-autocomplete="list" aria-expanded={open} aria-controls="fit-home-suggestions"
        aria-activedescendant={current ? "fit-home-option-" + highlight : undefined}
        maxLength={80} required value={query}
        onChange={(e) => { setQuery(e.target.value); setFocused(true); setHighlight(-1); }}
        onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); setHighlight(-1); }} onKeyDown={handleKey} />
      <button type="submit">חיפוש</button>
    </div>
    <div id="fit-home-suggestions" role="listbox" className="fit-home-suggestions" aria-label="דגמים שנמצאו" hidden={!open}>
      {matches.map((model, i) => <Link prefetch={false} href={"/fit/" + model.key} key={model.key} id={"fit-home-option-" + i}
        role="option" aria-selected={highlight === i} tabIndex={-1}
        onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setHighlight(i)}><bdi>{model.label}</bdi></Link>)}
    </div>
  </form>;
}
