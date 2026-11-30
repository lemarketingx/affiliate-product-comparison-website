"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Bell, ChevronDown } from "lucide-react";
import { parseWatches, priceCents, WATCH_LIMIT, WATCH_STORAGE_KEY, type PriceObservation } from "../../lib/dealpilot/price-watch";

export function WatchForm({ observation, title }: { observation: PriceObservation; title: string }) {
  const [target, setTarget] = useState((Math.max(1, Math.floor(observation.cents * 0.9)) / 100).toFixed(2));
  const [message, setMessage] = useState("");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cents = priceCents(target);
    if (!cents) {
      setMessage("הזינו יעד מחיר חיובי בשקלים, עד שתי ספרות אחרי הנקודה.");
      return;
    }
    try {
      const current = parseWatches(localStorage.getItem(WATCH_STORAGE_KEY));
      const rest = current.filter((watch) => watch.id !== observation.id);
      if (rest.length >= WATCH_LIMIT) {
        setMessage("רשימת המעקב מלאה. הסירו מוצר מהרשימה כדי לפנות מקום.");
        return;
      }
      localStorage.setItem(WATCH_STORAGE_KEY, JSON.stringify([
        { id: observation.id, variant: observation.variant, title, target: cents }, ...rest,
      ]));
      setMessage("יעד המחיר נשמר בדפדפן.");
    } catch {
      setMessage("הדפדפן חסם שמירה מקומית. נסו לאפשר שמירת נתוני אתר.");
    }
  }

  return <details className="dp-price-watch-form">
    <summary><Bell size={17} aria-hidden="true" /> מעקב אחר המחיר <ChevronDown size={16} aria-hidden="true" /></summary>
    <form onSubmit={save}>
      <label>יעד מחיר בשקלים<input type="number" min="0.01" max="1000000" step="0.01" inputMode="decimal" required value={target} onChange={(event) => setTarget(event.target.value)} /></label>
      <button className="bl-cta" type="submit">שמירת יעד</button>
    </form>
    <p className="bl-fine">המעקב מתייחס לגרסה שנבדקה כרגע, לפני משלוח.</p>
    <div aria-live="polite">{message}</div>
    <Link href="/watchlist">לרשימת מעקב המחירים</Link>
  </details>;
}
