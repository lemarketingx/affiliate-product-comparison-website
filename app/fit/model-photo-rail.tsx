"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type PhotoModel = { key: string; label: string; image: string };

export function ModelPhotoRail({ models }: { models: PhotoModel[] }) {
  const rail = useRef<HTMLUListElement>(null);
  const [limits, setLimits] = useState({ start: true, end: false });
  function update() {
    const list = rail.current;
    if (!list) return;
    const offset = Math.abs(list.scrollLeft);
    const next = { start: offset < 3, end: offset >= list.scrollWidth - list.clientWidth - 3 };
    setLimits((prev) => prev.start === next.start && prev.end === next.end ? prev : next);
  }
  useEffect(() => {
    const list = rail.current;
    if (!list) return;
    const observer = new ResizeObserver(update);
    observer.observe(list);
    update();
    return () => observer.disconnect();
  }, []);
  function slide(forward: boolean) {
    const list = rail.current;
    if (!list) return;
    list.scrollBy({ left: (forward ? -1 : 1) * list.clientWidth * 0.76,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  return <section className="fit-photo-section" aria-labelledby="fit-photo-heading">
    <div className="fit-photo-heading">
      <h2 id="fit-photo-heading">אביזרים לשואבים לפי דגם</h2>
      <div className="fit-photo-controls">
        <button type="button" aria-label="לדגמים הקודמים" aria-controls="fit-photo-list" onClick={() => slide(false)} disabled={limits.start}><ChevronRight size={20} aria-hidden="true" /></button>
        <button type="button" aria-label="לדגמים הבאים" aria-controls="fit-photo-list" onClick={() => slide(true)} disabled={limits.end}><ChevronLeft size={20} aria-hidden="true" /></button>
      </div>
    </div>
    <ul ref={rail} id="fit-photo-list" dir="rtl" className="fit-photo-rail" onScroll={update} tabIndex={0} aria-label="דגמים לבחירה לפי תמונה">
      {models.map(({ key, label, image }) => <li key={key}>
        <Link href={"/fit/" + key} prefetch={false}>
          {/* A small local product photo; the visible model label gives the link its name. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" width={240} height={180} decoding="async" />
          <bdi>{label}</bdi>
        </Link>
      </li>)}
    </ul>
  </section>;
}
