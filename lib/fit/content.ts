// Copy and structured data for FIT pages. Built only from reference data and counted listings:
// no claim here is invented (no ratings, savings, stock or "original" status).
import { ACCESSORY_KINDS, brandBySlug, DEVICE_TYPES, KIND_BY_SLUG, modelLabel, relationsFor, type FitModel, type KindSlug } from "./reference.ts";
import type { Coverage } from "./listing.ts";

export const FIT_NAME = "MASHAVE FIT";
export const FIT_TITLE = "מה מתאים למכשיר שלי?";
export const FIT_SLOGAN = "פחות לנחש. יותר להתאים.";

export const modelPath = (m: FitModel) => `/fit/${m.brand}/${m.slug}`;
export const kindPath = (m: FitModel, kind: KindSlug) => `/fit/${m.brand}/${m.slug}/${kind.replace(/_/g, "-")}`;
export const accessoriesPath = (kind: KindSlug) => `/fit/accessories/${kind.replace(/_/g, "-")}`;

export type Faq = { q: string; a: string };
export const GENERAL_FAQ: Faq[] = [
  { q: "איך יודעים מה הדגם המדויק של השואב?", a: "שם הדגם מופיע בדרך כלל על מדבקה בתחתית הרובוט או מתחת למכסה העליון, וגם באפליקציה של היצרן במסך פרטי המכשיר. כדאי לבדוק את השם המלא: לדגמים עם שמות דומים, כמו S8 ו־S8 Pro Ultra, יש לפעמים חלקים שונים." },
  { q: "מה ההבדל בין התאמה מאומתת לבין ״תואם לפי הצהרת המוכר״?", a: "התאמה מאומתת מבוססת על אסמכתה: מספר חלק שמופיע בעמוד היצרן, או בדיקה ידנית של צוות ״מה שווה״. ״תואם לפי הצהרת המוכר״ פירושו שהמוכר מציין את הדגם בשם המוצר, אבל לא אימתנו זאת. במקרה כזה בדקו את רשימת הדגמים והתמונות בעמוד המוכר לפני הרכישה." },
  { q: "מה זה אביזר תחליפי?", a: "אביזר שמיוצר בידי יצרן אחר ומיועד להתאים למכשיר, ולא בידי יצרן המכשיר עצמו. האיכות והחומרים משתנים בין מוכרים. אנחנו לא מציגים אביזר כמקורי בלי אסמכתה." },
  { q: "איך נבדק המחיר?", a: "אנחנו בודקים מחדש את המחיר של כל מוצר כמה פעמים ביום, ומציגים רק מחיר שנבדק ב־30 השעות האחרונות, עם זמן הבדיקה. מוצר שהמחיר שלו לא נבדק לאחרונה יורד מהרשימה עד הבדיקה הבאה. המחיר הסופי נקבע בקופה של החנות." },
  { q: "האם ״מה שווה״ מוכר את המוצרים?", a: "לא. ״מה שווה״ הוא אתר השוואה עצמאי. חלק מהקישורים הם קישורי שותפים: אם תקנו דרכם ייתכן שנקבל עמלה, בלי עלות נוספת לכם." },
];

export function modelFaq(m: FitModel, c: Coverage): Faq[] {
  const name = modelLabel(m);
  const kinds = ACCESSORY_KINDS.filter((k) => (c.kinds[k.slug] ?? 0) > 0);
  const out: Faq[] = [];
  if (kinds.length)
    out.push({ q: `אילו אביזרים מצאנו ל־${name}?`, a: `כרגע: ${kinds.map((k) => `${k.plural} (${c.kinds[k.slug]})`).join(", ")}. ${c.verified ? `${c.verified} מהם עם התאמה מאומתת. ` : ""}ליד כל מוצר כתוב על מה מבוססת ההתאמה.` });
  const parts = relationsFor(m.brand, m.slug).filter((r) => r.partNumber);
  if (parts.length)
    out.push({ q: `מה המק״טים של היצרן ל־${name}?`, a: parts.map((r) => `${r.accessory}: ${r.partNumber}`).join(". ") + ". לפי עמודי האביזרים של היצרן עצמו. מודעה שמופיע בה המק״ט מסומנת כהתאמה מאומתת." });
  return [...out, ...GENERAL_FAQ];
}

export function modelIntro(m: FitModel, c: Coverage, kind?: KindSlug | null): string {
  const name = modelLabel(m);
  const k = kind ? KIND_BY_SLUG.get(kind)! : null;
  const n = kind ? c.kinds[kind] ?? 0 : c.total;
  if (!n) return `עדיין לא מצאנו ${k ? k.plural : "אביזרים"} שמתאימים ל־${name} לפי הכללים שלנו. אנחנו לא מנחשים התאמה.`;
  return `${n} מוצרים שמתאימים ל־${name}${k ? ` בקטגוריית ${k.plural}` : ""}, מ־AliExpress ומחנויות בישראל. לכל מוצר כתוב על מה מבוססת ההתאמה, ואם הוא מקורי או תחליפי.`;
}

export function faqJsonLd(faq: Faq[]) {
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
}
export function collectionJsonLd(origin: string, path: string, name: string, description: string, links: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org", "@type": "CollectionPage", name, description, url: origin + path, inLanguage: "he-IL",
    ...(links.length ? { mainEntity: { "@type": "ItemList", itemListElement: links.slice(0, 30).map((l, i) => ({ "@type": "ListItem", position: i + 1, name: l.name, url: origin + l.path })) } } : {}),
  };
}

export const deviceLabel = (brand: string) => DEVICE_TYPES.find((d) => d.slug === brandBySlug(brand)?.device)?.label ?? "מכשיר";
