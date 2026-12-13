# TACHLES 2.0 — מטריצת יכולות (מקור אמת יחיד)

עודכן: 2026-12-13 · ענף `feature/tachles-2-discovery-mvp` · סטטוסים: NOT STARTED / IN PROGRESS / IMPLEMENTED / TESTED / BLOCKED / READY FOR REVIEW.
"TESTED" = בדיקות יחידה/E2E על fixtures עברו. אין בדיקה חיה מול פרודקשן (הדומיין חסום מהסביבה) ואין מיגרציה שהוחלה בפרודקשן.

| יכולת | סטטוס | הוכחה / חסם |
|---|---|---|
| נתב כוונות (`/start`, `lib/tachles/intent.ts`) | TESTED | 8 בדיקות יחידה + 8 E2E (320–1920px) |
| שערי מוכנות 4 רמות (`readiness.ts`) | TESTED | בדיקות יחידה; FULLY רק עם מחיר טרי + מפרט + תאימות מאומתים |
| סל וחישוב עלות (`basket.ts`) | TESTED | סכום חלקי, חריגת תקציב, הצעת צמצום, מצב שיתוף |
| PROJECT: עמוד תבנית אחת-לכל-תבנית מאושרת (`/project/[id]`) | TESTED | שאלון, כמויות, "יש לי", תקציב, שיתוף ב-URL; E2E 16/16. אין עדיין הצעות מאומתות — מוצג "אין הצעת רכישה מאומתת" |
| PROJECT: קלט חופשי בתוך העמוד, החלפת מוצר, בדיקת התאמה מחדש | NOT STARTED | |
| PROJECT: מס ומשלוח | NOT STARTED | רק כש-`cfg.verified` |
| PROJECT: תבניות מעבר ל-16 הקיימות (השקיה, תחנות עבודה, גיימינג, רובוטי שואב, רכב, חיות, מעבר דירה, כלים) | NOT STARTED | לא מוצגות כפעילות עד שיש פתרון אמין |
| שכבת מפרטים (סכמות + ולידציה, `specs.ts`) | TESTED | 4 בדיקות; מיגרציה נבדקה ב-pglite (7). **לא הוחלה בפרודקשן** |
| אימות מפרטים באדמין (UI) | NOT STARTED | ה-RPC קיימים, אין מסך |
| אירועי פרויקט (`dp_project_track`) | IN PROGRESS | מיגרציה קיימת; אין adapter/ניטור בצד לקוח |
| FIT קיים (דגמים, התאמה, ראיות) | TESTED | לפני המשימה; 547 התאמות "possible" |
| FIT מורחב (SKU, שמות חלופיים, מחיר ליחידה, מקורי/תואם, זיהוי התאמה שגויה) | NOT STARTED | |
| CHECK | NOT STARTED | `ENGINE_READY.check=false`; הנתב מציין זאת בגלוי |
| HOME | NOT STARTED | `ENGINE_READY.home=false` |
| Design System + עיצוב מחדש | IN PROGRESS | `/start` ו-`/project` בשפה חדשה בקוד; Figma במושב צפייה בלבד. שאר האתר טרם |
| דשבורד מדידה/הכנסות + ייבוא דוח עמלות | NOT STARTED | `dp_provider_reports`=0 ⇒ הכנסה מאומתת = "לא ידוע", לא אפס |
| Search Console | BLOCKED | דורש בעלות/DNS של הבעלים |
| SEO/GEO לעמודי פרויקט | NOT STARTED | עמודי הפרויקט noindex עד מוכנות |
| מנוע צמיחה (שמירה, תזכורות, מעקב מחיר) | NOT STARTED | בלי הודעות חיצוניות ללא הסכמה |
| אדמין מאוחד | NOT STARTED | קיים `/admin/catalog`, `/admin/fit` |
| זיהוי מוצר בתמונה / ברקוד | BLOCKED | אין מקור נתונים/ספק |
| התראות מייל | BLOCKED | ללא ספק; מחוץ להרשאות |
| מיזוג ל-main / פריסה / מיגרציה בפרודקשן | BLOCKED | דורש אישור מפורש |

סטטוס אחרון של בדיקות: typecheck נקי · 312/312 יחידה · build עובר · E2E project+start 16/16 · (lint לא הורץ בסבב זה: NOT TESTED).
