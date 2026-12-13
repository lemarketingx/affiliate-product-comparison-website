"use client";
import { useEffect } from "react";

/** One anonymous counter per browser session, per event. Nothing identifying is sent. */
export function TrackBeacon({ engine, event, template }: { engine: string; event: string; template?: string }) {
  useEffect(() => {
    const key = `tc-track:${engine}:${event}:${template ?? ""}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch {}
    const body = JSON.stringify({ engine, event, template });
    if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "text/plain" })))
      void fetch("/api/track", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
  }, [engine, event, template]);
  return null;
}
