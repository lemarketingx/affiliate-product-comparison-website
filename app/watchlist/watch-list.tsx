"use client";

import Link from "next/link";
import { Illustration } from "../illustrations";
import { useEffect, useState } from "react";
import { parseWatches, watchFeedPath, watchState, WATCH_STORAGE_KEY, type PriceObservation, type PriceWatch } from "../../lib/dealpilot/price-watch";
import { formatShekels } from "../../lib/dealpilot/urls";

export function WatchList() {
  const [watches, setWatches] = useState<PriceWatch[] | null>(null);
  const [prices, setPrices] = useState<PriceObservation[] | null>(null);
  const [error, setError] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const ids = watches?.map((watch) => watch.id).sort().join(",") ?? "";

  useEffect(() => {
    function read() {
      try {
        setWatches(parseWatches(localStorage.getItem(WATCH_STORAGE_KEY)));
        setStorageError(false);
      } catch {
        setWatches([]);
        setStorageError(true);
      }
    }
    function update(event: StorageEvent) {
      if (event.key === WATCH_STORAGE_KEY || event.key === null) read();
    }
    read();
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);

  useEffect(() => {
    if (!ids) return;
    let controller: AbortController | undefined;
    async function load() {
      controller?.abort();
      const next = new AbortController();
      controller = next;
      try {
        const response = await fetch("/api/price-watch?" + new URLSearchParams({ ids }), { signal: next.signal });
        if (!response.ok) throw Error("Price unavailable");
        const data: { prices: PriceObservation[] } = await response.json();
        if (next.signal.aborted) return;
        setPrices(data.prices);
        setError(false);
      } catch {
        if (next.signal.aborted) return;
        setPrices(null);
        setError(true);
      }
    }
    function resume() {
      if (document.visibilityState === "visible") void load();
    }
    void load();
    const timer = window.setInterval(resume, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", resume);
    return () => {
      controller?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [ids, refresh]);

  function remove(id: string) {
    try {
      const next = parseWatches(localStorage.getItem(WATCH_STORAGE_KEY)).filter((watch) => watch.id !== id);
      localStorage.setItem(WATCH_STORAGE_KEY, JSON.stringify(next));
      setWatches(next);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  if (!watches) return <p role="status">טוען רשימת מעקב…</p>;
  if (!watches.length) return <div className="fp-calc">
    <Illustration name="price" />
    <p role="status">{storageError ? "שמירת נתוני האתר חסומה בדפדפן." : "עדיין אין מוצרים במעקב. בחרו מוצר והגדירו לו יעד מחיר."}</p>
    <Link className="fp-btn" href="/deals">למציאת מוצרים</Link>
  </div>;

  return <section className="fp-calc">
    <button className="fp-btn fp-btn-sm" type="button" onClick={() => setRefresh((value) => value + 1)}>בדקו מחירים עכשיו</button>
    {error && <p role="status">בדיקת המחיר לא זמינה כרגע. נסו שוב בהמשך.</p>}
    {storageError && <p role="status">השינוי לא נשמר בדפדפן.</p>}
    <ul className="dp-price-watches">
      {watches.map((watch) => {
        const observed = prices?.find((row) => row.id === watch.id);
        const state = watchState(watch, observed);
        return <li key={watch.id}>
          <Link href={"/products/" + watch.id + "?via=watch"} dir="auto">{watch.title}</Link>
          <p>היעד שלכם <bdi>{formatShekels(watch.target / 100)}</bdi></p>
          <div role="status">
            {state === "variant_changed" ? "הספק דיווח מחיר לגרסה אחרת. פתחו את המוצר כדי להגדיר מעקב לגרסה החדשה."
              : !prices && !error ? "טוען מחיר…"
              : !observed ? "אין בדיקת מחיר עדכנית לגרסה זו."
              : <><strong>{state === "reached" ? "יעד המחיר הושג" : "המחיר עדיין גבוה מהיעד"}</strong> · <bdi>{formatShekels(observed.cents / 100)}</bdi><br />
                <small>נבדק {new Intl.DateTimeFormat("he-IL", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" }).format(new Date(observed.observedAt))}</small></>}
          </div>
          <div className="fp-actions">
            <a href={watchFeedPath(watch)}>עדכון דרך RSS</a>
            <button type="button" onClick={() => remove(watch.id)} aria-label={"הסרת מעקב אחר " + watch.title}>הסרה</button>
          </div>
        </li>;
      })}
    </ul>
  </section>;
}
