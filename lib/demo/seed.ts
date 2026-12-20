// Synthetic demo data. Every title starts with the demo marker; none of these products, prices,
// images or links is real. Used only when DEALPILOT_DEMO_MODE=1.
export const DEMO_MARK = "הדגמה · ";

type P = { id: string; title: string; brand: string; cat: [string, string]; img: "tech" | "car" | "home" | "tools" | "garden" | "pets"; price: number; orders: number; status?: "published" | "rejected"; hours?: number };
const C = { tech: ["tech", "טכנולוגיה וטעינה"], car: ["car", "מותגים לרכב"], home: ["home", "בית"], tools: ["tools", "כלי עבודה"], garden: ["garden", "גינה"], pets: ["pets", "חיות מחמד"] } as const;
const p = (id: number, title: string, brand: string, cat: keyof typeof C, price: number, orders = 500, status: "published" | "rejected" = "published", hours = 2): P =>
  ({ id: "9" + String(1000000 + id), title, brand, cat: [...C[cat]] as [string, string], img: cat, price, orders, status, hours });

export const DEMO_PRODUCTS: P[] = [
  p(1, "מטען קיר 65W USB-C כפול", "דוגמה-טק", "tech", 89.9),
  p(2, "סוללת גיבוי 20,000mAh עם תצוגה", "דוגמה-טק", "tech", 119),
  p(3, "כבל USB-C לטעינה מהירה 2 מטר", "דוגמה-טק", "tech", 24.5, 900),
  p(4, "מצלמת דרך 2K עם חיישן G", "דוגמה-דרייב", "car", 249),
  p(5, "מצלמת דרך אחורית משלימה", "דוגמה-דרייב", "car", 129),
  p(6, "מחזיק טלפון לרכב מגנטי", "דוגמה-דרייב", "car", 34.9),
  p(7, "משאבת אוויר ניידת לרכב", "דוגמה-דרייב", "car", 159),
  p(8, "ערכת מברגים מדויקים 48 ביטים", "דוגמה-כלים", "tools", 54),
  p(9, "מקדחה נטענת 20V עם שתי סוללות", "דוגמה-כלים", "tools", 289, 1200),
  p(10, "ערכת מפתחות ברגים 40 חלקים", "דוגמה-כלים", "tools", 119),
  p(11, "פלס לייזר צולב", "דוגמה-כלים", "tools", 99),
  p(12, "ערכת טפטפות להשקיית גינה (ערכה בסיסית)", "דוגמה-גינה", "garden", 79),
  p(13, "בקר השקיה דיגיטלי לברז", "דוגמה-גינה", "garden", 139),
  p(14, "צינור טפטוף 16 מ״מ, גליל 50 מטר", "דוגמה-גינה", "garden", 89),
  p(15, "מתקן מים אוטומטי לחתולים", "דוגמה-חיות", "pets", 129),
  p(16, "מאכיל אוטומטי עם טיימר", "דוגמה-חיות", "pets", 179),
  p(17, "מסרק פרווה עם כפתור ניקוי", "דוגמה-חיות", "pets", 39),
  p(18, "מנורת שולחן LED עם שליטה בחום הצבע", "דוגמה-בית", "home", 109),
  p(19, "מפצל שקעים עם הגנת ברק, 6 שקעים", "דוגמה-בית", "home", 69),
  p(20, "חיישן פתיחת דלת אלחוטי", "דוגמה-בית", "home", 49),
  // robot-vacuum parts (rejected only for brand/sales, as in production) so FIT has material to demonstrate
  p(31, "חלקי חילוף לשואב אבק רובוטי Dreame L10s Ultra: מברשת צד ומסנן HEPA", "ללא מותג", "home", 54.9, 2242, "rejected", 1),
  p(32, "מסנן HEPA להחלפה עבור Dreame L10s Ultra, 4 יחידות", "ללא מותג", "home", 29.5, 640, "rejected", 2),
  p(33, "תואם לרובוט שואב אבק Roborock S8 Pro Ultra: מברשת ראשית, מסנן ומטלית", "ללא מותג", "home", 61.3, 1800, "rejected", 3),
  p(34, "מטליות להחלפה עבור Roborock S8 Pro Ultra, 4 יחידות", "ללא מותג", "home", 22.9, 950, "rejected", 1),
  p(35, "שקיות אבק תואמות ל-Roborock S8 Pro Ultra, 6 יחידות", "ללא מותג", "home", 34.2, 410, "rejected", 2),
  p(36, "מברשת ראשית להחלפה עבור Roborock S7 MaxV Ultra", "ללא מותג", "home", 27.4, 700, "rejected", 1),
];

export const DEMO_OFFERS = [
  { external_id: "99001", name: "הדגמה · מטען נייד 10,000mAh", category: "מחשבים וסלולר", price: 99, commission_percent: 3, list_price: 129 },
  { external_id: "99002", name: "הדגמה · אוזניות אלחוטיות עם ביטול רעשים", category: "אודיו", price: 199, commission_percent: 3, list_price: null },
  { external_id: "99003", name: "הדגמה · מקלדת מכנית קומפקטית", category: "מחשבים וסלולר", price: 249, commission_percent: 3, list_price: null },
  { external_id: "99004", name: "הדגמה · עכבר אלחוטי שקט", category: "מחשבים וסלולר", price: 69, commission_percent: 3, list_price: 89 },
];

/** SQL for the synthetic rows; ids are fake, links are inert (`example.invalid`). */
export function productInsertSql(x: P): { text: string; values: unknown[] } {
  return {
    text: `insert into dp_products (product_id, title, title_language, brand, shop_name, category_slug, category_label, image, images, product_url, affiliate_url,
      orders, status, reject_reasons, price, currency, price_field, price_method, price_observed_at, price_check_at, first_seen_at, first_published_at, last_seen_at)
      values ($1, $2, 'he', $3, 'חנות הדגמה', $4, $5, $6, '[]', 'https://example.invalid/demo/' || $1, 'https://example.invalid/demo-go/' || $1, $7, $8,
      case when $8 = 'rejected' then '{brand}'::text[] else '{}'::text[] end, $9, 'ILS', 'target_sale_price', 'search',
      now() - make_interval(hours => $10::int), now() - make_interval(hours => $10::int), now() - interval '4 days', case when $8 = 'published' then now() - interval '4 days' else null end, now())`,
    values: [x.id, DEMO_MARK + x.title, x.brand, x.cat[0], x.cat[1], `/demo/${x.img}.svg`, x.orders, x.status, x.price, x.hours],
  };
}
