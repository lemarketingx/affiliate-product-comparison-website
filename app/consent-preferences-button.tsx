"use client";
import { CONSENT_OPEN_EVENT } from "./consent-based-analytics";

/** Footer link-style button that reopens the analytics consent banner. */
export function ConsentPreferencesButton() {
  return (
    <button type="button" className="bl-footer-link" onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}>
      העדפות מדידה
    </button>
  );
}
