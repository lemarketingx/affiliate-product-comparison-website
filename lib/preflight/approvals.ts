// Owner approval of public content. Everything is a draft until listed here.
// To publish: add an entry, e.g. "type:dashcam": { approvedAt: "2026-11-20", by: "owner" }.
const OWNER_APPROVAL = { approvedAt: "2026-11-15", by: "owner" } as const;

// Approved by the site owner on 2026-11-15 ("מאשר הכל"): all destinations and guides.
// Claims marked "נדרש אימות" keep their label after approval.
export const APPROVALS: Record<string, { approvedAt: string; by: string }> = Object.fromEntries(
  [
    "type:security-recorder", "type:wireless-camera", "type:dashcam", "type:smart-home", "type:charger",
    "type:powerbank", "type:earbuds", "type:smartwatch", "type:car-gadgets", "type:led-lighting",
    "type:grooming", "type:clothing", "type:kids-toys", "type:safety-gear",
    "guide:plugs-power", "guide:cellular-sim", "guide:shipping-customs", "guide:warranty-returns", "guide:dont-order",
  ].map((key) => [key, OWNER_APPROVAL]),
);

for (const slug of ["charger-65w-devices", "charger-65w-box", "charger-65w-israel"]) {
  APPROVALS["guide:" + slug] = { approvedAt: "2026-11-30", by: "owner-request" };
}

// Owner approved publishing GDE-09 on 2026-12-02 ("מאשר").
APPROVALS["guide:usb-c-cable-fast-charging"] = { approvedAt: "2026-12-02", by: "owner" };
// Owner approved publishing GDE-10 and GDE-11 on 2026-12-02 ("מאושר").
APPROVALS["guide:iphone-charger-watts"] = { approvedAt: "2026-12-02", by: "owner" };
APPROVALS["guide:power-bank-flight"] = { approvedAt: "2026-12-02", by: "owner" };

// TACHLES 2.0 templates: the owner (2026-12-14, "FULL GO") asked to complete all ten and keep hidden only the ones
// that fail the readiness gate (lib/tachles/template-gate.ts, enforced by tests/template-gate.test.mjs). These ten pass it.
// Revoke any of them by deleting its line. Approval does not mean any product is verified: readiness stays per offer.
for (const id of ["garden-irrigation", "gaming-setup", "home-workstation", "printers", "moving-home", "hand-tools", "pets", "home-maintenance", "car-accessories", "robot-vacuum"])
  APPROVALS["type:" + id] = { approvedAt: "2026-12-14", by: "owner-request:readiness-gate" };

export type Visibility = { status: "approved" | "draft"; visible: boolean };

/** Drafts are visible only in development or when explicitly enabled for QA. */
export function draftsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.NODE_ENV === "development" || env.DEALPILOT_SHOW_DRAFTS === "true";
}

export function visibility(key: string, env?: Record<string, string | undefined>): Visibility {
  const approved = Object.prototype.hasOwnProperty.call(APPROVALS, key);
  return { status: approved ? "approved" : "draft", visible: approved || draftsEnabled(env) };
}
