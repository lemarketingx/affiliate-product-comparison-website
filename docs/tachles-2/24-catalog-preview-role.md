# 24 · Read-only role for CATALOG PREVIEW (proposal, not applied)

**שורה תחתונה:** הכנתי תפקיד `dp_preview_ro` לקריאה בלבד, SQL, בדיקות הרשאות ו-rollback. הכול נבדק על PostgreSQL 16 מקומי (מסד זמני). **לא הופעל בשום מסד אמיתי.** ההפעלה בייצור דורשת אישור מפורש שלך.

## קבצים (מחוץ ל-`supabase/migrations` בכוונה)
- `supabase/proposals/catalog-preview-role/01-role.sql` · התפקיד, ההרשאות, מדיניות RLS.
- `supabase/proposals/catalog-preview-role/02-permission-tests.sql` · בדיקות הרשאות.
- `supabase/proposals/catalog-preview-role/99-rollback.sql` · ביטול מלא (לא נוגע בנתונים).
- `scripts/pg-preview-role-check.sh` · מריץ הכול על מסד זמני: מיגרציות, התפקיד, הפעלה חוזרת, בדיקות, rollback, הפעלה אחרי rollback.

## מה התפקיד יכול
| | |
|---|---|
| התחברות | `LOGIN`, בלי סיסמה בקובץ (את הסיסמה מגדיר הבעלים בדשבורד), `connection limit 10`, `default_transaction_read_only=on`, `statement_timeout=8s` |
| תכונות | לא superuser, לא `BYPASSRLS`, לא יוצר DB/תפקידים, אין חברות בתפקידים אחרים, אין `inherit` |
| טבלאות | `SELECT` ברמת עמודה בלבד על: מוצרים (`dp_products`), היסטוריית מחירים (`dp_price_snapshots`), הצעות ספקים (`dp_provider_offers`), התאמות (`dp_fit_matches`, `dp_fit_decisions`), מפרטים (`dp_product_specs`), קמפיינים (`dp_campaign_announcements`). מותגים, דגמים, מחירים ותמונות הם עמודות של הטבלאות האלה |
| שורות (RLS) | מוצרים `published` או `rejected` (נדרש ל-FIT: חלקי צד שלישי שנדחו רק בגלל מותג/מכירות) ולא `manual_unpublished`; הצעות `published` בלבד; מפרטים `verified`/`unverified`; היסטוריית מחירים רק של מוצרים גלויים |
| פונקציות | `EXECUTE` על 7 פונקציות STABLE: `dp_catalog`, `dp_price_history`, `dp_offers_public_page`, `dp_offers_public_facets`, `dp_fit_candidates`, `dp_fit_decisions_list`, `dp_active_campaign`, ועל `dp_offer_query` (IMMUTABLE, פרסור חיפוש). שום פונקציה אחרת |
| אסור | INSERT/UPDATE/DELETE/TRUNCATE, יצירת אובייקטים, `SET ROLE`, קריאת הזמנות/עמלות/קליקים/אירועי פרויקט/דוחות/ייבואים/ריצות, `auth.users`, סודות |

## תוצאות בדיקות (PostgreSQL 16.15, מסד זמני)
`PREVIEW ROLE CHECKS PASSED`: תכונות התפקיד; **אין ביצוע על אף פונקציה מעבר לשמונה** (כולל הרשאות PUBLIC וירושה; פונקציות טריגר מוחרגות כי אי אפשר לקרוא להן); אין הרשאת כתיבה ואין SELECT ברמת טבלה על אף טבלה; `dp_catalog` מחזיר רק שורה מפורסמת; RLS מסתיר לא-מפורסם; קריאות אסורות נדחות (`dp_commissions`, `dp_click_events`, `dp_project_events`, `dp_provider_reports`, `dp_commission_imports`, `dp_import_runs`, `link_detail`); כתיבות אסורות נדחות; `dp_offer_publish_eligible`, `dp_commission_dashboard`, `dp_fit_sync` נדחות; אי אפשר לעבור ל-`service_role`/`postgres`. כולל הפעלה חוזרת ו-rollback.

## ממצא חשוב שתוקן
`dp_offer_publish_eligible` היתה ברשימת הפונקציות המותרות ל-CATALOG PREVIEW, אבל היא **כותבת** (מעדכנת ומפרסמת הצעות). הוסרה מהרשימה, ונוספה בדיקה שכל פונקציה ברשימה היא STABLE.

## נקודות לשיקולך
- `commission_rate` ברמת מוצר נחשפת (הפונקציה `dp_catalog` בוחרת אותה). זה שיעור שהספק מפרסם, לא הכנסה. אם לא רצוי, צריך להסיר אותה מהפונקציה במיגרציה נפרדת.
- `dp_price_snapshots.fields` (שדות גולמיים מה-API) נחשפת כי `dp_price_history` משתמשת ב-`select *`.
- התאמות ברמת "הצהרת מוכר" ו"מאומת יצרן" נקראות כפי שהן; ההבחנה נשארת באפליקציה.

## הפעלה (רק אחרי אישור, ורצוי קודם בענף Supabase/פרויקט בדיקה)
1. הרץ `01-role.sql` ב-SQL Editor. 2. הגדר סיסמה: `alter role dp_preview_ro password '<חזקה>';` (לא להדביק בצ׳אט או בקובץ). 3. ב-Vercel (פרויקט ה-Preview בלבד) הגדר `DEALPILOT_PREVIEW_MODE=catalog` ו-`DEALPILOT_PREVIEW_DATABASE_URL=postgresql://dp_preview_ro:<סיסמה>@<host>:5432/postgres` (מחרוזת ה-pooler של Supabase). **אל תגדיר** `DEALPILOT_SUPABASE_SERVICE_ROLE_KEY` שם: האפליקציה מסרבת לעבוד אם הוא קיים (fail closed). 4. rollback: `99-rollback.sql`.
קוד האפליקציה (`lib/catalog-store/preview-db.ts`) מקבל רק כתובת של `dp_preview_ro`. **לא הורץ מול מסד אמיתי.**

---
## עדכון 2026-12-14 (גרסה 2): אין גישה לטבלאות כלל
בעקבות הנחיית הבעלים (להסיר עמלות, נתוני הכנסות/משתמשים/עסקאות ושדות פנימיים):
- התפקיד `dp_preview_ro` **אינו מחזיק שום הרשאת SELECT על טבלה או עמודה**, ואין לו policies. הוסרו: `commission_rate`, `commission_percent/amount`, `fields` (שדות גולמיים של הספק), `run_id`, `link_detail`, `price_missing_count`, הערות פנימיות של החלטות FIT.
- הוא מריץ רק 7 פונקציות עטיפה בסכמה `dp_preview` (STABLE, `SECURITY DEFINER`, `search_path=''`, בלי SQL דינמי), שקוראות לפונקציה הציבורית הקיימת ומסירות בכל עומק את המפתחות הרגישים (`dp_preview.strip`). הפונקציות הציבוריות עצמן STABLE (בדיקה) ולכן אינן מסוגלות לכתוב.
- SECURITY DEFINER: בדיקה שיש בדיוק 7, שאין בהן `execute/format` ושה-search_path נעול. `dp_active_campaign` הציבורית כבר הייתה DEFINER ומחזירה רק כותרת ותאריכים.
- ארכיטקטורת Supabase: החיבור הוא התחברות אמיתית כתפקיד (פורט pooler, משתמש `dp_preview_ro.<project_ref>`), כל קריאה עטופה ב-`begin read only` באפליקציה (גם אם pooler במצב transaction מאבד ברירות מחדל של סשן), ללא PostgREST וללא service role.
- בדיקות (PG16 מקומי, `scripts/pg-preview-role-check.sh`, כולל התחברות כתפקיד ב-`scripts/pg-preview-app-check.mjs`): חיוביות (7 הפונקציות מחזירות נתונים, `strip` בעומק), שליליות (קריאת טבלאות, עמודות עמלה/fields, כל כתיבה, DDL, `SET ROLE`, פונקציות ציבוריות ופרטיות, גם בטרנזקציית read write), הרשאות PUBLIC/בירושה (בדיקת כל ה-pg_proc), הפעלה חוזרת, Rollback והפעלה אחרי Rollback: **כולן עברו**.
- **מגבלה חשובה:** הבדיקה רצה על PG16 מקומי. Supabase פועל על PG17 ויש בו תפקידים נוספים; לא נבדק על מסד Supabase אמיתי (לא הופעל בשום פרויקט).
- **פער גרסאות מסד:** בפרודקשן אין עדיין `dp_product_specs` ושאר מיגרציות 20261213+, אבל 7 הפונקציות בסקופ קיימות ב-20261207. לכן הסקריפט הזה ניתן להפעלה גם בלי המיגרציות החדשות (אומת: הפונקציות בסקופ נוצרות ב-20261116–20261207; לא הורץ מול הפרודקשן).
- הערה: בעץ הנוכחי, `dp_fit_candidates` מחזיר גם מוצרים שאינם "published" (לצד FIT של צד שלישי). זה מידע קטלוגי ציבורי ואינו כולל עמלות אחרי ה-strip.
