# 35 · שתי חבילות מיגרציה נפרדות (2026-12-15). לא הופעלו בשום מסד אמיתי

**מצב בפרודקשן (נמדד, קריאה בלבד):** 32 מיגרציות, האחרונה `20261207100644`. חסרות: `20261213120000` (מפרטים ואירועים), `20261214120000` (עמלות), ו-`20261215100000` (KSP ב-FIT, מסמך 32).

## תלויות (נבדק על PG16: מצב שקול לפרודקשן, ללא 13)
- **14 (עמלות) אינה תלויה ב-13 (מפרטים).** הוחלה על מצב "עד 20261207" בלי 13 והצליחה; 13 הוחלה אחריה והצליחה. 15 גם היא בלתי תלויה. **אפשר בכל סדר ובנפרד, כפי שהמלצת.**
- התלות היחידה של 14 בטבלה קיימת: `dp_click_events` (קיימת בפרודקשן מ-20261116).
- סדר מומלץ: **(א) 13 → בדיקות → (ב) 14 → בדיקות → (ג) 15.** כל אחת בטרנזקציה אחת (`begin…commit` בקובץ), כך שכישלון מבטל אותה כולה.

## חבילה א: מפרטים ואירועים
- קובץ: `supabase/migrations/20261213120000_tachles_specs_events.sql`; Rollback: `supabase/rollbacks/20261213120000_tachles_specs_events.down.sql` (מוחק נתוני מפרטים/אירועים: לייצא קודם; לא מכיל עמלות).
- טבלאות חדשות: `dp_product_specs`, `dp_spec_changes`, `dp_project_events`. שינוי בטבלאות קיימות: אין. RLS: מופעל, בלי policies. הרשאות: service_role בלבד (select/insert/update; ל-`dp_spec_changes` select/insert).
- **שונה היום:** `grant usage, select on all sequences in schema public` הוחלף ב-`grant … on sequence dp_product_specs_id_seq, dp_spec_changes_id_seq`. נבדק.

## חבילה ב: עמלות
- קובץ: `supabase/migrations/20261214120000_commission_imports.sql`; Rollback לא-הרסני: `…down.sql` (מעביר ל-`dp_archive`), שחזור: `…restore.sql`.
- טבלאות חדשות: `dp_commission_imports`, `dp_commissions`, `dp_commission_events` + 3 אינדקסים. שינוי בטבלאות קיימות: אין. RLS מופעל. הרשאות service_role: select/insert/update (**אין delete**, נבדק).
- **שונה היום:** ההרשאה הרחבה על כל הרצפים הוחלפה ב-`grant usage, select on sequence dp_commission_imports_id_seq, dp_commission_events_id_seq`. נבדק: service_role מכניס שורות; anon/authenticated ללא גישה לרצפים.
- `dp_archive`: סכמה שנוצרת ב-Rollback בלבד; `revoke all … from public, anon, authenticated`; נבדק שה-anon ללא usage; הטבלאות שמועברות אליה נשמרות עם האינדקסים. restore: `insert … on conflict do nothing` (אידמפוטנטי) ו-`setval` לרצפים; נבדק פעמיים בלי כפילויות (שורות 2/4/4 לפני ואחרי).

## חבילה ג (חדשה): KSP ב-FIT בלי חיתוך גיל. ראה מסמך 32.

## בדיקות שעברו (PG16, `scripts/pg-migration-check.sh`)
החלה מלאה · בדיקות תפקודיות · Rollback · החלה חוזרת · שימור והחזרת נתוני עמלות · הרשאות רצפים · אין גישת API ל-`dp_archive`.
**לא נבדק:** PG17 של Supabase; גודל/זמן על נתוני ייצור (הטבלאות החדשות ריקות, ולכן נעילות זניחות).

## אופן הפעלה בדפדפן (רק אחרי אישורך הנפרד לכל חבילה)
Supabase Dashboard → פרויקט `dealpilot` (לא `mortgai`) → SQL Editor → הדבק את הקובץ → Run. לפני: Database → Backups, ודא גיבוי מהיום. אחרי: `select count(*) from supabase_migrations.schema_migrations` ובדיקת הטבלאות החדשות; אם נרשם כשל, הרץ את ה-down.
