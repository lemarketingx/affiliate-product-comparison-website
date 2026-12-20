// Navigation by what the visitor wants to do. Engine names (PROJECT, CHECK, FIT, HOME) stay internal.
export const PUBLIC_NAV_LINKS = [
  { href: "/start", label: "תכננו לי קנייה", mobile: "תכננו לי קנייה", match: ["/start", "/project", "/missions", "/autopilot"] },
  { href: "/check", label: "בדקו לי מוצר", mobile: "בדקו לי מוצר", match: ["/check"] },
  { href: "/fit", label: "מצאו מה מתאים לי", mobile: "מצאו מה מתאים לי (אביזרים לפי דגם)", match: ["/fit"] },
  { href: "/home", label: "הבית שלי", mobile: "הבית שלי", match: ["/home", "/watchlist"] },
  { href: "/deals", label: "חיפוש מוצרים", mobile: "כל המוצרים", match: ["/deals", "/search", "/products", "/categories", "/brands", "/promotions", "/compare"] },
] as const;

/** The catalog, kept as a secondary strip: still one click away, no longer the site's identity. */
export const CATALOG_LINKS = [
  { href: "/deals?market=il", market: "il", label: "קונים בישראל" },
  { href: "/deals?market=abroad", market: "abroad", label: "קונים מחו״ל" },
  { href: "/promotions", label: "מבצעים" },
  { href: "/categories", label: "קטגוריות" },
  { href: "/brands", label: "מותגים" },
  { href: "/guides", label: "מדריכי קנייה" },
] as const;
