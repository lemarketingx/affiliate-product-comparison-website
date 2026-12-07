"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

// One Google tag for the תכל׳ס GA4 Web Stream.
// Analytics loads only after explicit opt-in. Advertising storage stays denied.
const MEASUREMENT_ID = "G-0X26MGR3RJ";
export const CONSENT_OPEN_EVENT = "dealpilot:consent-open";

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
  useEffect(() => {
    try { const v = localStorage.getItem("dealpilot_analytics_choice_v2"); if (v === "yes" || v === "no") setChoice(v); } catch {}
    setReady(true);
  }, []);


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

  // The footer "העדפות מדידה" button reopens the banner (no floating button
  // that would cover the mobile buy bar).
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const reopen = () => setOpen(true);
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
  }, []);

  if (!ready || isAdmin) return null;
  // Prompt once for a new visitor. Both choices are explicit; no analytics before opt-in.
  const showBanner = open || choice === null;

  return (
    <>
    {showBanner && <section className="dp-consent" aria-label="העדפות מדידה">
      <p>
        {choice === "yes" ? "מדידת השימוש באתר (Google Analytics) מאושרת כרגע. אפשר לבטל בכל עת." :
         choice === "no" ? "מדידת השימוש באתר כבויה כרגע." :
         "האם לאפשר מדידת שימוש באתר באמצעות Google Analytics? הבחירה אינה משפיעה על הגלישה."}
      </p>
      <div className="dp-consent-actions">
        <button type="button" className="dp-consent-yes" onClick={() => { choose("yes"); setOpen(false); }}>אישור מדידה</button>
        <button type="button" className="dp-consent-no" onClick={() => { choose("no"); setOpen(false); }}>ללא מדידה</button>
        <a href="/privacy">פרטיות</a>
      </div>
    </section>}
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
