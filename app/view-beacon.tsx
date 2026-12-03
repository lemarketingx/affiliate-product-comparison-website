"use client";
import { useEffect } from "react";

/** Counts one anonymous view of a listing (or an AliExpress product page) per browser session, for CTR.
    Nothing identifying is sent or stored. */
export function ViewBeacon({ page, product }: { page: string; product?: string }) {
  useEffect(() => {
    const key = "tc-view:" + page + (product ? ":" + product : "");
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    const body = JSON.stringify(product ? { page, product } : { page });
    if (!navigator.sendBeacon?.("/api/view", new Blob([body], { type: "text/plain" })))
      void fetch("/api/view", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
  }, [page, product]);
  return null;
}
