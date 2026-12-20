# 38 · Preflight לפני הפעלה בפרודקשן — חבילה A הופעלה 2026-12-18; B ו־C ממתינות לאישור נפרד

עודכן 2026-12-18. פרויקט היעד: `dealpilot` (id `kjkkuhqebtyfohhvwnfs`, PG 17.11, eu-central-1, Free). **אין להשתמש** ב־`mortgai` / `kesher-mortgage-partners`.

## מצב ידוע (נבדק בקריאה בלבד ב־2026-12-14; לא נבדק מחדש היום — חיבור Supabase MCP לא היה זמין)
- חבילת KSP FIT (`20261215100000`) **הופעלה** (באישור) ונרשמה בהיסטוריה כגרסה `20261214151257`, שם `ksp_fit_no_expiry` (שם הקובץ בריפו שונה — לא להריץ שוב). אומתו: md5 של הפונקציה, ACL, בעלות, נתוני מוצרים/ספקים זהים (טביעת אצבע KSP זהה לפני/אחרי).
- אין בפרודקשן: `dp_product_specs`, `dp_spec_changes`, `dp_project_events`, `dp_commission*`, `dp_archive`, `dp_fit_verifications`.
- 9,052 מוצרי AliExpress, 50,287 הצעות ספק (45,641 KSP מפורסמות).
- **צעד 0 חובה לפני כל חבילה:** לחזור על בדיקות הקריאה (פרויקט, רשימת מיגרציות, קיום/היעדר הטבלאות, ספירות) — מצב ייצור עלול להיות שונה מהנתון למעלה.

## שלוש חבילות (כל אחת במיגרציה נפרדת, לא בטרנזקציה אחת; עצירה בכישלון)
| # | קובץ | מה משנה | תלות | Rollback | נבדק (PG16) |
|---|---|---|---|---|---|
| A | `20261213120000_tachles_specs_events.sql` | 3 טבלאות חדשות, RLS, service_role בלבד | אין | `rollbacks/…specs_events.down.sql` (מוחק טבלאות חדשות) | יישום, rollback, יישום מחדש |
| B | `20261214120000_commission_imports.sql` | 3 טבלאות עמלות חדשות | אין (A↔B בלתי תלויות) | `…commission_imports.down.sql` מעביר ל־`dp_archive` (לא הרסני) + `.restore.sql` | יישום, rollback ללא אובדן נתונים (2,4,4), שחזור פעמיים בלי כפילויות |
| C | `20261216100000_fit_verification_sources.sql` | טבלה חדשה `dp_fit_verifications` + אילוצי ראיות | אין | `…fit_verification_sources.down.sql` (מוחק; לייצא לפני אם יש רשומות) | 6 בדיקות אילוצים, הרשאות, rollback, יישום מחדש |

אף חבילה לא נוגעת בטבלאות קיימות, בנתוני מוצרים/ספקים או בהרשאות קיימות. שלושתן בלתי תלויות בקוד שפעיל היום באתר (הקוד לא קורא מהן עדיין, מלבד מה שכבר נפרס מ־A/B — לוודא מול הענף שפרוס).

## סדר מומלץ
A → בדיקות → C → בדיקות → B → בדיקות (עמלות אחרונות: הרגישות ביותר מסחרית).

## גיבוי
Free: אין גיבוי אוטומטי. כל שלוש החבילות מוסיפות טבלאות חדשות בלבד, ולכן "גיבוי" מספיק = ה־rollback המאומת + ספירות לפני. לא נדרשת הוצאה כספית. תוכנית גיבוי תקופתי: `40-backup-plan.md` (לא מופעלת).

## דרך ההרצה (לכל חבילה, אחרי אישור)
1. פרויקט = `dealpilot` (get_project: שם, region, PG).
2. `list_migrations`: החבילה לא רשומה; הטבלאות לא קיימות.
3. `apply_migration` (נרשם בהיסטוריה), שם בלי קידומת תאריך.
4. אימות: הטבלאות קיימות, `relrowsecurity = t`, anon/authenticated ללא הרשאות, service_role כן; ספירות מוצרים/הצעות זהות; `/`, `/fit`, `/api/health` נטענים (בדיקת אתר חי — דורשת גישה שאין לי כרגע).
5. כישלון → rollback מהקובץ, ודיווח.

## סיכונים
- עמלות (B): טבלאות ריקות בהתחלה; ייבוא עמלות אמיתי רק אחר כך ורק עם דוח שהוזן ידנית — אין תצוגת הכנסה בלי נתוני ספק מאומתים.
- מיגרציה נרשמת בגרסה לפי זמן ההרצה, לא לפי שם הקובץ (כמו ב־KSP FIT); לתעד אחרי כל הרצה.
- לא נבדק: הרצה מול PG17 אמיתי (נבדק על PG16 מקומי).

## מה נדרש ממך
אישור נפרד לכל חבילה (A / B / C) בנפרד, כולל סדר. בלי אישור — לא מופעל כלום.

## תוצאת הרצה — חבילה A (2026-12-18, באישור הבעלים)
- צעד 0: פרויקט `dealpilot` (PG 17.11, ACTIVE_HEALTHY); החבילה לא הייתה רשומה; שלוש הטבלאות לא היו קיימות.
- הורצה דרך `apply_migration` (שם `tachles_specs_events`), נרשמה בגרסה `20261218073131`. נוסח ה־SQL זהה לקובץ בריפו.
- אומת אחרי: 3 טבלאות קיימות, RLS פעיל בכולן, anon/authenticated ללא select ולא ב־ACL של PUBLIC, service_role כן; 6 פונקציות — EXECUTE ל־service_role בלבד; `dp_spec_stats`/`dp_spec_list` מחזירות `[]`; 0 שורות בטבלאות.
- ללא שינוי: dp_products 9,289 (אותו ערך לפני/אחרי ההרצה), dp_provider_offers 50,287, טביעת אצבע KSP זהה (`4007e52b…`).
- לא נבדק: טעינת האתר החי (`/`, `/fit`, `/api/health`) — אין לי גישה. לא הופעלו B ו־C.

## תוצאת הרצה — חבילה C (2026-12-18, באישור הבעלים)
- צעד 0: `dealpilot` PG 17.11 בריא; הטבלה לא הייתה קיימת ולא רשומה.
- הורצה דרך `apply_migration` (`fit_verification_sources`), נרשמה בגרסה `20261218073638`. נוסח ה־SQL זהה לקובץ בריפו.
- אומת: הטבלה קיימת, RLS פעיל, anon/authenticated ללא select ולא ב־ACL של PUBLIC, service_role כן, שני אילוצי הראיות קיימים, 0 שורות.
- ללא שינוי: dp_products 9,289, dp_provider_offers 50,287, טביעת אצבע KSP זהה, dp_fit_matches 562, dp_fit_decisions 0.
- לא נבדק: האתר החי. B לא הופעלה.

## תוצאת הרצה — חבילה B, עמלות (2026-12-18, באישור הבעלים)
- צעד 0: `dealpilot` PG 17.11 בריא; אין טבלאות `dp_commission*`, אין סכמת `dp_archive`, לא רשומה; עמודות `dp_click_events` הנדרשות ללוח המחוונים קיימות (provider, product_id, created_at, page, is_test).
- הורצה דרך `apply_migration` (`commission_imports`), נרשמה בגרסה `20261218100306`. ה־SQL זהה לקובץ בריפו, ללא `begin/commit` (העטיפה של apply_migration היא הטרנזקציה).
- אומת: 3 טבלאות עם RLS, anon/authenticated ללא select ולא ב־ACL של PUBLIC, service_role כן; 6 פונקציות EXECUTE ל־service_role בלבד; `dp_commission_dashboard` ו־`dp_commission_history` עובדות ומחזירות ריק; 0 שורות בכל הטבלאות.
- ללא שינוי: dp_products 9,289, dp_provider_offers 50,287, טביעת אצבע KSP זהה.
- לא נבדק: האתר החי. עמלות אמיתיות: אין; לא יובא דבר. Rollback לא היה נדרש (מוכן: `rollbacks/20261214120000_commission_imports.down.sql`, שומר נתונים ב־`dp_archive`).
- נשארת פתוחה: מיגרציה D (פונקציות אימות FIT) — לא מאושרת.

## Preflight — חבילה D, פונקציות אימות FIT (2026-12-18; לא הופעלה, ממתינה לאישור נפרד)
קובץ: `20261218100000_fit_verification_functions.sql` · Rollback: `rollbacks/20261218100000_fit_verification_functions.down.sql` (`drop function if exists` של שלוש הפונקציות בלבד).

**נבדק (קריאה בלבד מול `dealpilot`, PG 17.11):**
- שלוש הפונקציות (`dp_fit_verification_save/list/delete`) לא קיימות; החבילה לא רשומה בהיסטוריה → `create or replace` לא מחליף שום אובייקט קיים.
- `dp_fit_verifications` קיימת עם 15 העמודות וטיפוסיהן כפי ש־D מניחה (id, model, variant, kind, part_number, source_url, source_name, checked_at date, evidence, limitations, level, listing_id, listing_identity default 'none', listing_evidence, created_at); כל 17 האילוצים קיימים (כולל `dp_fit_verified_needs_evidence` ו־`dp_fit_verified_listing_identity`); 0 שורות; RLS פעיל.
- הרשאות: service_role — insert/delete כן; anon — ללא select. D נותנת EXECUTE ל־service_role בלבד ומסירה מ־public/anon/authenticated.
- תלויות: D לא תלויה בשום אובייקט אחר חוץ מהטבלה. אין נגיעה בטבלאות/פונקציות קיימות. dp_products 9,289 / dp_provider_offers 50,287.
- בדיקות מקומיות (PG16): שמירה, עדכון, מחיקה, דחיית verified בלי ראיות, id לא קיים → P0002, חסימת anon/authenticated, Rollback + יישום מחדש; בדיקת Playwright מקצה לקצה על pglite.

**לא נבדק:**
- הרצה על PG17 אמיתי: אין PG17 מקומי בסביבה (רק 16). ה־SQL משתמש רק ב־plpgsql/SQL רגיל (`create or replace function`, `jsonb`, `array`), ללא תכונה שהשתנתה בין 16 ל־17. לא נוצר branch של Supabase (עלות).
- האתר החי; התנהגות הממשק בפרודקשן אחרי ההפעלה.

**סיכונים:** נמוכים. פונקציות חדשות בלבד; בלי אישור D הממשק בייצור מציג "הפונקציות טרם הותקנו" ו־FIT לא משתנה. אחרי ההפעלה, רשומה "מאומת" לרשימה פועלת כאישור (גובר עליה רק החלטת אדמין) — לכן אין להזין רשומות אמת בלי בדיקה ידנית של המקור הרשמי. Rollback מוחק רק פונקציות; רשומות בטבלה נשארות.

**המלצה: GO** להפעלת D, באישור נפרד של הבעלים, בנוהל הרגיל (צעד 0, apply_migration, אימות הרשאות/ספירות, אימות שה־FIT הציבורי זהה לפני ואחרי).

## תוצאת הרצה — חבילה D, פונקציות אימות FIT (2026-12-18, באישור הבעלים)
- צעד 0 (מחדש, ממש לפני ההרצה): `dealpilot` PG 17.11 בריא; 0 פונקציות `dp_fit_verification_*`; 0 רשומות; dp_products 9,289, dp_provider_offers 50,287, dp_fit_matches 562.
- הורצה דרך `apply_migration` (`fit_verification_functions`), נרשמה בגרסה `20261218120201`. ה־SQL זהה לקובץ בריפו.
- אומת: 3 פונקציות, בעלים postgres, לא security definer; EXECUTE ל־service_role בלבד (anon/authenticated/PUBLIC — לא); `dp_fit_verification_list('{}')` מחזירה `[]`.
- FIT הציבורי זהה לפני/אחרי: טביעת אצבע של `dp_fit_matches` (`b8ae7b22…`) ושל `dp_fit_candidates` (`c1f6c241…`) לא השתנו; ספירות מוצרים/הצעות זהות.
- לא נבדק: האתר החי; כתיבה בפועל דרך הפונקציות בפרודקשן (לא נכתבה רשומת בדיקה בכוונה). Rollback לא היה נדרש.
