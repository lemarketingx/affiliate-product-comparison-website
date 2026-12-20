"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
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

type Choice = "yes" | "no" | null;
const CHOICE_KEY = "dealpilot_analytics_choice_v2";
const CHOICE_EVENT = "dealpilot:consent-changed";
// Kept in memory too, so a browser that blocks localStorage still honours the choice for this visit.
let memoryChoice: Choice = null;
function readChoice(): Choice {
  try { const v = localStorage.getItem(CHOICE_KEY); if (v === "yes" || v === "no") return v; } catch {}
  return memoryChoice;
}
function subscribeChoice(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(CHOICE_EVENT, notify);
  return () => { window.removeEventListener("storage", notify); window.removeEventListener(CHOICE_EVENT, notify); };
}
function storeChoice(v: "yes" | "no") {
  memoryChoice = v;
  try { localStorage.setItem(CHOICE_KEY, v); } catch {
    try { localStorage.removeItem(CHOICE_KEY); } catch {}
  }
  window.dispatchEvent(new Event(CHOICE_EVENT));
}

export function ConsentBasedAnalytics() {
  const pathname = usePathname();
  const isAdmin = pathname === "/admin" || pathname?.startsWith("/admin/");
  const [configured, setConfigured] = useState(false);
  // "pending" on the server and during hydration: the banner is never rendered before the stored choice is known.
  const stored = useSyncExternalStore<Choice | "pending">(subscribeChoice, readChoice, () => "pending");
  const ready = stored !== "pending";
  const choice: Choice = stored === "pending" ? null : stored;


  function choose(v: "yes" | "no") {
    const w = window as AnalyticsWindow;
    w["ga-disable-G-0X26MGR3RJ"] = v === "no";
    storeChoice(v);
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
  const [analyticsPreference, setAnalyticsPreference] = useState(false);
  useEffect(() => {
    const reopen = () => { setAnalyticsPreference(choice === "yes"); setOpen(true); };
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
  }, [choice]);

  if (!ready || isAdmin) return null;
  // Prompt once for a new visitor. Both choices are explicit; no analytics before opt-in.
  const showBanner = open || choice === null;

  return (
    <>
    {showBanner && <section className="dp-consent dp-consent-panel" aria-labelledby="dp-privacy-title">
      <div className="dp-consent-heading">
        <span className="dp-consent-brand">מה שווה</span>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>
      </div>
      <h2 id="dp-privacy-title">הגדרות פרטיות ועוגיות</h2>
      <p>עוגיות מדידה של Google Analytics רק באישורך, כדי לשפר את האתר. אפשר לשנות בכל עת.</p>
      <details className="dp-consent-details">
        <summary>הגדרות מתקדמות</summary>
        <div className="dp-consent-option"><div><strong>עוגיות חיוניות</strong><small>נדרשות לתפעול האתר ושמירת ההעדפות.</small></div><span>פעיל תמיד</span></div>
        <label className="dp-consent-option"><div><strong>עוגיות מדידה</strong><small>סטטיסטיקת שימוש באמצעות Google Analytics.</small></div><input type="checkbox" checked={analyticsPreference} onChange={e => setAnalyticsPreference(e.target.checked)} /></label>
        <p className="dp-consent-note">עוגיות פרסום והתאמה אישית אינן מופעלות.</p>
      </details>
      <a className="dp-consent-more" href="/privacy">מידע נוסף ומדיניות פרטיות</a>
      <div className="dp-consent-actions">
        <button type="button" className="dp-consent-yes" onClick={() => { choose("yes"); setOpen(false); }}>אשר הכל</button>
        <button type="button" className="dp-consent-no" onClick={() => { choose("no"); setOpen(false); }}>דחה הכל</button>
        <button type="button" className="dp-consent-save" onClick={() => { choose(analyticsPreference ? "yes" : "no"); setOpen(false); }}>שמירת הגדרות</button>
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
