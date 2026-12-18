# 11 · אנליטיקה ומדדים

## שורה תחתונה
המדידה הקיימת מכסה קליקים, חשיפות רשימות (CTR) ו־FIT. **משפך הפרויקט ומספר מבקרי האתר לא נמדדים כלל.** אירוע `verified_conversion` אפשרי רק מדוחות ספק אמיתיים, ואלה עדיין לא מחוברים.

## 1. עובדות מאומתות
- `dp_click_events` (קליקי יציאה; עמודות: provider, source, page, category, is_test), `dp_page_views` (יומי, אנונימי, בלי IP/עוגייה), `dp_fit_events` (חיפוש/ללא תוצאה/צפייה), `dp_provider_reports` (ריק).
- מדיניות פרטיות: אין מזהה מבקר, אין IP/UA (`CLAUDE.md`).
- הסכמת משתמש: קיים רכיב אנליטיקה מבוסס הסכמה (`app/consent-based-analytics.tsx`, לא נבדק לעומק).

## 2. מקורות
סכמת המסד, `CLAUDE.md`, `docs/ALIEXPRESS-ORDERS.md`.

## 3. הנחות
ספירה יומית אנונימית (כמו FIT) מספיקה כדי למדוד את המשפך; אין צורך בזיהוי מבקר.

## 4. הערכות: אירועים (כולם ספירה יומית אנונימית לפי תבנית)
`project_started` · `questionnaire_completed` · `solution_generated` · `product_matched` · `product_rejected` · `alternative_selected` · `budget_changed` · `product_removed` · `project_saved` · `project_shared` · `affiliate_link_clicked` (קיים כ־`dp_click_events`) · `verified_conversion` (**רק מ־`dp_provider_reports`**, לא מהערכה).

מדדי דשבורד (קיים ב־`/admin`, להוסיף): מבקרים (Search Console), פרויקטים שהתחילו, % השלמת שאלון, % קבלת פתרון, % מעבר לחנות, רכישות/הכנסה מאומתות, עמלה ממוצעת, RPV, עלות למבקר, פרויקטים פופולריים, **חיפושים ללא פתרון**, **מוצרים חסרים**, התאמות שנפסלו, רווחיות לפי קטגוריה.

כלל: קליקים ≠ המרות ≠ עמלות. הכנסה מוצגת רק מאומתת. אירוע זה "NOT MEASURED" עד שהספק מחזיר נתונים.

## 5. מידע חסר
פורמט דוחות KSP; הרשאת API של AliExpress; מקור "מבקרים" (Search Console אינו מחובר).

## 6. המלצות
1. טבלת אירועים אחת (`dp_project_events`: day, event, template, n) בסגנון FIT. מיגרציה לאישור.
2. מספר מבקרים: Search Console (חינם) ולא הרחבת `dp_page_views`, שמיועדת במכוון ל־CTR של רשימות.
