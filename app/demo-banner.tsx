import { demoMode } from "../lib/demo-mode";

export function DemoBanner() {
  if (!demoMode()) return null;
  return (
    <div role="note" className="demo-banner" data-testid="demo-banner">
      <strong>סביבת הדגמה.</strong> המוצרים, המחירים והתמונות כאן הם נתוני הדגמה סינתטיים ואינם מוצרים או מחירים אמיתיים. אין לקנות על סמך המסך הזה.
    </div>
  );
}
