import { previewMode } from "../lib/preview-mode";

export function DemoBanner() {
  const mode = previewMode();
  if (!mode) return null;
  return (
    <div role="note" className="demo-banner" data-testid="demo-banner" data-mode={mode}>
      {mode === "demo" ? (
        <><strong>סביבת הדגמה.</strong> המוצרים, המחירים והתמונות כאן הם נתוני הדגמה סינתטיים ואינם מוצרים או מחירים אמיתיים. אין לקנות על סמך המסך הזה.</>
      ) : (
        <><strong>תצוגת קטלוג לבדיקה.</strong> קריאה בלבד: לא נרשמים קליקים או צפיות, ואין ניהול. האתר אינו מאונדקס.</>
      )}
    </div>
  );
}
