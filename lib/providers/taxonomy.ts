// The unified TACHLES category system. Every provider category maps to one of these slugs; the
// provider's own category is kept as the sub-category. KSP mapping: public.dp_tc_category (SQL).
// AliExpress catalog categories (lib/dealpilot/categories.ts) use the same slugs where they overlap.

export type TcCategory = { slug: string; label: string; short: string; sources: readonly string[] };

export const TC_CATEGORIES: readonly TcCategory[] = [
  { slug: "tech", label: "מחשבים, סלולר וצילום", short: "טכנולוגיה", sources: ["מחשבים וסלולר", "צילום", "גיימינג"] },
  { slug: "audio", label: "סאונד ושמע", short: "סאונד", sources: ["סאונד"] },
  { slug: "tv", label: "טלוויזיות ומסכים", short: "טלוויזיות", sources: ["טלוויזיות"] },
  { slug: "appliances", label: "מוצרי חשמל ומיזוג", short: "מוצרי חשמל", sources: ["מוצרי חשמל", "מיזוג וחימום"] },
  { slug: "home", label: "בית, תאורה ובית חכם", short: "לבית", sources: ["לבית", "רהיטים", "תאורה", "ניקיון", "בית חכם", "סניטריה"] },
  { slug: "kitchen", label: "מטבח, קפה ותה", short: "מטבח", sources: ["למטבח", "קפה ותה"] },
  { slug: "tools", label: "כלי עבודה וגינה", short: "כלי עבודה", sources: ["כלי עבודה", "לגינה"] },
  { slug: "outdoor", label: "קמפינג ובישול חוץ", short: "קמפינג", sources: ["קמפינג", "בישול חוץ"] },
  { slug: "sport", label: "ספורט, אופניים וקורקינטים", short: "ספורט", sources: ["ספורט", "גלגלים"] },
  { slug: "car", label: "לרכב", short: "רכב", sources: ["לרכב"] },
  { slug: "kids", label: "ילדים, תינוקות וצעצועים", short: "ילדים", sources: ["צעצועים", "תינוקות", "ציוד לבית הספר"] },
  { slug: "beauty", label: "טיפוח, בישום ובריאות", short: "טיפוח", sources: ["Beauty", "בשמים", "פארם", "בריאות"] },
  { slug: "fashion", label: "אופנה, תיקים ושעונים", short: "אופנה", sources: ["הלבשה", "תיקים ומזוודות", "שעונים"] },
  { slug: "office", label: "ציוד משרדי", short: "משרד", sources: ["למשרד"] },
];

/** Owner decision 2026-12-06: technology leads browse views (home, /deals). KSP categories that count as technology. */
export const PRIORITY_TC: readonly string[] = ["tech", "audio", "tv"];

const BY_SLUG = new Map(TC_CATEGORIES.map((c) => [c.slug, c]));
export const tcCategory = (slug: string | null | undefined) => (slug ? BY_SLUG.get(slug) ?? null : null);
export const isTcSlug = (slug: unknown): slug is string => typeof slug === "string" && BY_SLUG.has(slug);
