"use client";
import { useEffect, useRef, useState } from "react";

/** Decorative product thumbnails on the home path cards. A thumbnail that fails to load (a KSP image
    blocked outside Israel, a removed file) is dropped; when none load, the placeholder is shown instead
    of broken images. Images that failed before hydration are caught on mount. */
export function PathThumbs({ srcs, placeholder }: { srcs: string[]; placeholder: React.ReactNode }) {
  const [failed, setFailed] = useState<Set<number>>(() => new Set());
  const refs = useRef<(HTMLImageElement | null)[]>([]);
  const fail = (i: number) => setFailed((f) => (f.has(i) ? f : new Set(f).add(i)));
  useEffect(() => {
    refs.current.forEach((img, i) => { if (img && img.complete && img.naturalWidth === 0) fail(i); });
  }, []);
  const ok = srcs.map((src, i) => ({ src, i })).filter(({ i }) => !failed.has(i));
  if (!ok.length) return <>{placeholder}</>;
  return <>{ok.map(({ src, i }) => (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img key={i} ref={(el) => { refs.current[i] = el; }} src={src} alt="" loading="lazy" decoding="async"
      referrerPolicy="no-referrer" onError={() => fail(i)} />
  ))}</>;
}
