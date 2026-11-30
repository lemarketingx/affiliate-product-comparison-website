"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

// One Google tag for the DealPilot GA4 Web Stream.
// Analytics loads only after explicit opt-in. Advertising storage stays denied.
const MEASUREMENT_ID = "G-0X26MGR3RJ";

type AnalyticsWindow = Window & {
  dataLayer?: unknown[][];
  "ga-disable-G-0X26MGR3RJ"?: boolean;
  gtag?: (...args: unknown[]) => void;
};

export function ConsentBasedAnalytics() {
  const pathname = usePathname();
  const isAdmin = pathname === "/admin" || pathname?.startsWith("/admin/");
  const [configured, setConfigured] = useState(false);
  const [choice, setChoice] = useState<"yes" | "no" | null>(null);
  const [ready, setReady] = useState(false);
  const controlsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try { const v = localStorage.getItem("dealpilot_analytics_choice_v2"); if (v === "yes" || v === "no") setChoice(v); } catch {}
    setReady(true);
  }, []);

  useLayoutEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const root = document.documentElement;
    const updateOffset = () => {
      const offset = Math.ceil(window.innerHeight - controls.getBoundingClientRect().top);
      root.style.setProperty("--dp-analytics-offset", `${offset}px`);
    };

    const observer = new ResizeObserver(updateOffset);
    observer.observe(controls);
    window.addEventListener("resize", updateOffset);
    updateOffset();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateOffset);
      root.style.removeProperty("--dp-analytics-offset");
    };
  }, [ready, choice, isAdmin]);

  function choose(v: "yes" | "no") {
    const w = window as AnalyticsWindow;
    w["ga-disable-G-0X26MGR3RJ"] = v === "no";
    try { localStorage.setItem("dealpilot_analytics_choice_v2", v); } catch {
      try { localStorage.removeItem("dealpilot_analytics_choice_v2"); } catch {}
    }
    if (v === "no") {
      w.gtag?.("consent", "update", { analytics_storage: "denied" });
      for (const cookie of document.cookie.split(";")) {
        const name = cookie.split("=")[0].trim();
        if (name === "_ga" || name.startsWith("_ga_")) {
          document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`;
          document.cookie = `${name}=; Max-Age=0; Path=/; Domain=${location.hostname}; SameSite=Lax`;
        }
      }
    } else if (initialized.current) {
      w.gtag?.("consent", "update", { analytics_storage: "granted" });
      lastPageView.current = null;
    }
    setChoice(v);
  }
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const initialized = useRef(false);
  const lastPageView = useRef<string | null>(null);

  useEffect(() => {
    if (isAdmin || choice !== "yes" || initialized.current) return;
    initialized.current = true;

    const analyticsWindow = window as AnalyticsWindow;
    analyticsWindow.dataLayer ??= [];
    analyticsWindow.gtag ??= (...args: unknown[]) => {
      analyticsWindow.dataLayer?.push(args);
    };

    // Explicit analytics opt-in precedes config; advertising remains denied.
    analyticsWindow.gtag("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    analyticsWindow.gtag("set", "ads_data_redaction", true);
    analyticsWindow.gtag("js", new Date());
    analyticsWindow.gtag("config", MEASUREMENT_ID, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });

    // The old opt-in preference is obsolete; it must not grant consent.
    try {
      localStorage.removeItem("dealpilot_analytics_consent_v1");
    } catch {
      // Browsers may block localStorage; no storage permission is assumed.
    }
    setConfigured(true);
  }, [choice, isAdmin]);

  useEffect(() => {
    if (isAdmin || choice !== "yes" || !configured || !scriptLoaded || !pathname) return;
    if (lastPageView.current === pathname) return;
    const analyticsWindow = window as AnalyticsWindow;
    lastPageView.current = pathname;
    analyticsWindow.gtag?.("event", "page_view", {
      page_path: pathname,
      // Exclude query parameters and fragments, which may contain search text.
      page_location: window.location.origin + pathname,
      page_title: document.title,
    });
  }, [choice, configured, scriptLoaded, pathname, isAdmin]);

  if (!ready || isAdmin) return null;

  return (
    <>
    <div ref={controlsRef} className={choice === null ? "dp-analytics-controls" : "dp-analytics-controls is-compact"}>
      {choice === null ? (
        <section aria-label="העדפות מדידה">
          <p>האם לאפשר מדידת שימוש באתר באמצעות Google Analytics? הבחירה אינה משפיעה על הגלישה.</p>
          <div className="dp-analytics-actions">
            <button type="button" onClick={() => choose("yes")}>אישור מדידה</button>
            <button type="button" onClick={() => choose("no")}>ללא מדידה</button>
            <a href="/privacy">פרטיות</a>
          </div>
        </section>
      ) : (
        <button type="button" onClick={() => { if (choice === "yes") choose("no"); else setChoice(null); }}>
          {choice === "yes" ? "ביטול מדידה" : "העדפות מדידה"}
        </button>
      )}
    </div>
    {choice === "yes" && configured && <Script
      id="dealpilot-ga4-library"
      src={`https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`}
      strategy="afterInteractive"
      onReady={() => setScriptLoaded(true)}
      onLoad={() => setScriptLoaded(true)}
    />}
    </>
  );
}
