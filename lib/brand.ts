// The ONE place the public brand name lives. A rename (shortlist in
// docs/BRAND-NAMING.md) is a change here plus the wordmark, and only after the
// owner approves it. 2026-12-02: the owner set תכל׳ס (TACHLES) as the brand in the V2 brief.
// 2026-12-20: the owner renamed the brand to מה שווה (mashave). Wordmark, icon and og.png are built by scripts/brand-assets.py.
export const BRAND = {
  name: "מה שווה",
  latin: "MASHAVE",
  /** Hebrew tagline; name-neutral so it survives a rename. */
  tagline: "מוצאים מוצרים. בודקים לפני שקונים",
  /** Brand book 1.0 (2026-12): slogan, marketing line and the main call to action. */
  slogan: "פחות לחפש. יותר לחסוך.",
  promise: "לפני שקונים, בודקים מה שווה.",
  cta: "בואו נמצא מה באמת שווה",
} as const;
