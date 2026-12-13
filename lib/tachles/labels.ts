import type { Engine, Intent } from "./intent.ts";

export const INTENT_LABEL: Record<Intent, string> = {
  find_product: "חיפוש מוצר",
  solve_problem: "פתרון לבעיה",
  plan_project: "תכנון פרויקט",
  find_accessory: "אביזר או חלק חילוף מתאים",
  check_purchase: "בדיקת כדאיות לפני רכישה",
  find_alternative: "חיפוש חלופה",
  maintain_product: "תחזוקת מוצר קיים",
  unknown: "לא הבנו עדיין",
};

export const ENGINE_INFO: Record<Engine, { name: string; line: string; href: string | null }> = {
  project: { name: "TACHLES PROJECT", line: "תכנון רכישה לפי מטרה: מה צריך, מה כבר בקופסה ומה חסר.", href: "/missions" },
  fit: { name: "TACHLES FIT", line: "אביזרים וחלקי חילוף לפי דגם מדויק, עם רמת ביטחון.", href: "/fit" },
  catalog: { name: "קטלוג", line: "מוצרים עם מחיר שהספק החזיר, מקור ושעת בדיקה.", href: "/deals" },
  check: { name: "TACHLES CHECK", line: "בדיקת כדאיות לפי היסטוריית מחירים שמדדנו, עלויות נוספות וחלופות.", href: "/check" },
  home: { name: "TACHLES HOME", line: "ציוד אישי, אחריות, תחזוקה ורכישות חוזרות. נשמר בדפדפן שלכם בלבד.", href: "/home" },
};

export const START_EXAMPLES = [
  "אני רוצה להתקין מצלמה בחצר בלי חשמל",
  "אני רוצה להפוך את הבית לבית חכם",
  "אני צריך חלק חילוף לשואב שלי",
  "מסנן ל Roborock S8",
  "האם כדאי לקנות מצלמת דרך",
];
