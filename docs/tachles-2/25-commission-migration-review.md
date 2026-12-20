# 25 · סקירת מיגרציית העמלות לפני הפעלה בייצור

**שורה תחתונה:** המיגרציה מוסיפה רק אובייקטים חדשים, בלי לשנות טבלה קיימת ובלי נעילות על טבלאות קיימות. נבדקה ב-PostgreSQL 16 וב-pglite, כולל rollback והפעלה חוזרת. **לא הופעלה בייצור ולא תופעל בלי אישור מפורש.**

## קבצים
- `supabase/migrations/20261214120000_commission_imports.sql`
- Rollback: `supabase/rollbacks/20261214120000_commission_imports.down.sql`
- בדיקות: `supabase/tests/commission_imports.pgtest.sql` (PG16), `tests/commission-db.test.mjs` (pglite), `tests/e2e/admin-commissions.spec.ts`, `scripts/pg-migration-check.sh`.

## שינויי סכמה
| סוג | אובייקט | פירוט |
|---|---|---|
| טבלה חדשה | `dp_commission_imports` | היסטוריית ייבוא: ספק, שם קובץ, סוג, sha256, ספירות (נוצרו/עודכנו/זהות/נדחו/כפולות), מיפוי, דוח שגיאות (עד 500) |
| טבלה חדשה | `dp_commissions` | מפתח `(provider, order_id)`; סכום ומטבע מקוריים; `ils_amount` רק עם `fx_rate`+`fx_source`+`fx_date`; KSP רק ILS; סטטוס pending/paid/canceled |
| טבלה חדשה | `dp_commission_events` | יומן שינויי סטטוס וסכום |
| אינדקסים | `dp_commissions_product_idx` (חלקי), `dp_commissions_ordered_idx`, `dp_commission_events_order_idx` | על טבלאות חדשות וריקות |
| פונקציות חדשות | `dp_click_engine`, `dp_commission_import`, `dp_commission_existing`, `dp_commission_history`, `dp_commission_import_errors`, `dp_commission_dashboard` | פרמטר jsonb אחד (חוץ מ-`dp_click_engine(text)`) |
| טבלאות קיימות | **אין שינוי** | `dp_commission_dashboard` רק **קוראת** מ-`dp_click_events` |

## RLS והרשאות
RLS פעיל בשלוש הטבלאות, בלי מדיניות (רק `service_role` עוקף). `revoke all` מ-`public, anon, authenticated` על הטבלאות והפונקציות; `service_role` מקבל `select, insert, update` על הטבלאות החדשות ו-`execute` על הפונקציות. הבדיקה ב-PG16 מוודאת ש-`anon` ו-`authenticated` נדחים.
שורה אחת נוגעת בקיים: `grant usage, select on all sequences in schema public to service_role`. `service_role` כבר מחזיק בזה לפי המיגרציות הקודמות, כך שזו פעולה חוזרת. (לא אומת מול ההרשאות בפועל בייצור.)

## סיכוני נעילה
`create table`/`create index` על אובייקטים חדשים וריקים: אין המתנה על טבלאות קיימות. `create or replace function` לפונקציות חדשות. ה-`grant ... all sequences` לוקח נעילת קטלוג קצרה. סיכון נעילה נמוך מאוד; מומלץ בכל זאת לבצע מחוץ לשעת ריצה של ג׳ובי הקטלוג (cron 02:17-05:14 UTC, וגם GitHub Action ל-price refresh כל 4 שעות).

## השפעה על נתונים וגרסה נוכחית
אין שינוי בנתונים קיימים. הגרסה שבייצור לא משתמשת בטבלאות האלה. הקוד החדש (`/admin/commissions`) מציג הודעה ברורה אם הטבלאות עדיין לא קיימות (נבדק בקוד: `try/catch` בעמוד), ולכן אפשר לפרוס קוד לפני המיגרציה. ייבוא אמיתי של עמלות יתאפשר רק אחרי המיגרציה.

## הפעלה חוזרת ו-rollback (נבדק, PG16)
מיגרציה → rollback (`COMMISSION ROLLBACK OK`, הטבלאות והפונקציות הוסרו) → הפעלה מחדש (`COMMISSION RE-APPLY OK`). **ה-rollback מוחק נתוני עמלות שיובאו:** יש לייצא קודם.

## מה אני צריך ממך
אישור מפורש להרצה בייצור (או בענף Supabase קודם, מומלץ). עד אז לא הורצה.

---
## חבילת סקירה סופית (2026-12-14)
**קבצים:** `supabase/migrations/20261214120000_commission_imports.sql` (SQL מלא), `supabase/rollbacks/20261214120000_commission_imports.down.sql`, `supabase/rollbacks/20261214120000_commission_imports.restore.sql`, `supabase/tests/commission_imports.pgtest.sql`, `scripts/pg-migration-check.sh`.

**שינוי מהותי מגרסה קודמת: Rollback אינו מוחק נתוני עמלות.** ה-down מעביר את שלוש הטבלאות (`dp_commission_imports`, `dp_commissions`, `dp_commission_events`) עם האינדקסים לסכמה `dp_archive` (לא נגישה ל-anon/authenticated). נתוני העמלות נשמרים. ה-restore מחזיר אותם אחרי הפעלה מחדש, אידמפוטנטי ללא דריסה. נבדק על PG16: 2/3/3 שורות לפני rollback, אותן שורות בארכיון, אותן שורות אחרי restore (פעמיים, בלי כפילויות), והארכיון לא נגיש ל-anon.

**טבלאות חדשות:** 3 (לעיל). **שינוי בטבלאות קיימות:** אין. דבר אחד נוגע בקיים: `grant usage, select on all sequences … to service_role`. **RLS:** מופעל על כל השלוש, בלי policies (service role בלבד). **הרשאות:** פונקציות `dp_commission_*` ו-`dp_click_engine` מוגבלות ל-service_role. **אינדקסים:** `dp_commissions_product_idx`, `dp_commissions_ordered_idx`, `dp_commission_events_order_idx`. **נעילות:** יצירת טבלאות חדשות בלבד; ללא נעילה על טבלאות קיימות; שניות בודדות. **השפעה על קוד:** רק מסלולי `/admin/commissions` ו-`/admin/readiness`; האתר הציבורי לא קורא לטבלאות אלה. **הפעלה חוזרת:** נבדקה (`if not exists`, rollback, החלה מחדש, restore).

**גיבוי לפני הפעלה (נדרש מהבעלים, אני לא מבצע):** (1) Supabase Dashboard → Database → Backups: ודא גיבוי יומי אחרון או הפעל Point-in-Time; (2) לפני ההפעלה, ייצוא לוגי: `pg_dump --schema-only` של סכמת public (בדפדפן: Dashboard → Database → Backups → Download). המיגרציה יוצרת טבלאות חדשות בלבד, לכן אין נתונים קיימים בסיכון.

**מצב נוכחי:** לא הופעלה בשום מסד אמיתי. **הפעלה רק באישור מפורש נפרד.** שים לב: בפרודקשן חסרות גם מיגרציות 20261213 (מפרטים ואירועים) ו-20261214; יש להחליט אם מפעילים אותן יחד או בנפרד.
