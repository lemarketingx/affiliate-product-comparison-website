// Provider-neutral navigation: where you buy first, then how you browse.
export const PUBLIC_NAV_LINKS = [
  { href: "/deals", market: "all", label: "הכל", mobile: "כל המוצרים" },
  { href: "/deals?market=il", market: "il", label: "קונים בישראל", mobile: "קונים בישראל" },
  { href: "/deals?market=abroad", market: "abroad", label: "קונים מחו״ל", mobile: "קונים מחו״ל" },
  { href: "/promotions", label: "מבצעים", mobile: "מבצעים" },
  { href: "/categories", label: "קטגוריות", mobile: "כל הקטגוריות" },
  { href: "/brands", label: "מותגים", mobile: "מותגים" },
  { href: "/fit", label: "TACHLES FIT", mobile: "TACHLES FIT: אביזרים לפי דגם", fit: true },
  { href: "/missions", label: "כלי קנייה", mobile: "כלי קנייה ומחשבונים" },
] as const;

