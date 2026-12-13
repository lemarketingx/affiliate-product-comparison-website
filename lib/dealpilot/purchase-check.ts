export function shoppingAmount(raw: string, allowZero = false): number | null {
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(raw.trim())) return null;
  const n = Number(raw.trim().replace(",", "."));
  return Number.isFinite(n) && n <= 1_000_000 && (allowZero ? n >= 0 : n > 0) ? n : null;
}

export function shoppingDifference(ourAmount: number, otherAmount: number): number {
  return (Math.round(ourAmount * 100) - Math.round(otherAmount * 100)) / 100;
}

type Check = [label: string, text: string];
const byType: Record<string, Check> = {
  "אוזניות": ["חיבור ונוחות", "בדקו אם החיבור מתאים למכשיר (Bluetooth, USB-C או 3.5 מ״מ) ואם המבנה מתאים לכם: בתוך האוזן או על האוזן."],
  "מטען": ["טעינה בפועל", "בדקו מה ההספק ליציאה אחת, האם תקן הטעינה מתאים למכשיר ואם הכבל כלול."],
  "מטען לרכב": ["התאמה לרכב", "בדקו שמתח החיבור וסוג היציאות מתאימים לרכב ולמכשירים שלכם."],
  "כבל": ["מחברים ואורך", "בדקו את שני הקצוות ואת האורך, והאם הכבל תומך בטעינה, וידאו או העברת נתונים לפי מה שאתם צריכים."],
  "מארגן כבלים": ["מידות", "בדקו את עובי הכבלים שהמארגן יכול להכיל ומה כלול בחבילה."],
  "שואב": ["הדגם והתחנה", "בדקו את שם הדגם המדויק, מה כלול בתחנת העגינה ואם אפשר להשיג פילטרים ומברשות לדגם."],
};

export function purchaseChecks(title: string, type: string | null, market: "local" | "import"): Check[] {
  const lead = /^\s*(?:אוזניות|headphones|earbuds)\b/i.test(title) || /^\s*אוזניות(?:\s|$)/.test(title) ? "אוזניות"
    : /^\s*שואב(?:\s|$)/.test(title) ? "שואב" : type;
  return [
    lead && Object.hasOwn(byType, lead) ? byType[lead] : ["דגם ותכולה", "השוו את אותו דגם ואותה גרסה, ובדקו אילו אביזרים כלולים בקופסה."],
    market === "local"
      ? ["איסוף או משלוח", "בדקו מלאי בסניף, עלות משלוח ומועד אספקה לפי הכתובת שלכם."]
      : ["הסכום בקופה", "בדקו שהגרסה שבחרתם במחיר הנכון, ומה המחיר עם משלוח ומסים לישראל."],
    market === "local"
      ? ["אחריות והחזרה", "בדקו מי נותן את האחריות, לכמה זמן ומה תנאי ההחזרה."]
      : ["אחריות והחזרה", "בדקו ביקורות על הגרסה שלכם, מי נותן אחריות ומה יעלה להחזיר את המוצר."],
  ];
}
