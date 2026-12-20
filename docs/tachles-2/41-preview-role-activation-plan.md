# 41 · תוכנית הפעלה סופית ל-dp_preview_ro (לא בוצעה — ממתינה לאישורך)

## מה נבדק מול הפרודקשן (קריאה בלבד, 2026-12-14, PG 17.11)
- אין סכמת `dp_preview` ואין תפקיד `dp_preview_ro`. התפקידים `anon`, `authenticated`, `service_role`, `authenticator` קיימים.
- **ברירות מחדל של הרשאות (`pg_default_acl`) חלות רק על הסכמות `public`, `storage`, `graphql*`, `extensions`** — לא על סכמה חדשה. לכן אובייקטים ב-`dp_preview` לא יקבלו אוטומטית הרשאות ל-`anon`/`authenticated`; ההרשאות היחידות הן אלה שה-SQL נותן במפורש.
- שבע הפונקציות הציבוריות בבעלות `postgres`, והרשאות EXECUTE שלהן: `postgres` ו-`service_role` בלבד.
- `authenticator`: `statement_timeout=8s`, `lock_timeout=8s` (חל על PostgREST, לא על הרול שלנו, שיש לו timeout משלו).
- **Exposed schemas של PostgREST לא ניתן לקריאה ב-SQL** (מוגדר בדשבורד). בדיקה ידנית שלך: Supabase → Project Settings → API → *Exposed schemas* — חייב להכיל רק `public` (ו-`graphql_public`), **ללא** `dp_preview`. גם אם הוסיפו בטעות, `anon`/`authenticated` אינם מקבלים USAGE על הסכמה, אך הבדיקה נדרשת.

## סדר הביצוע (אחרי אישורך)
1. **שלב 0 (קריאה בלבד, אתה בדשבורד):** אימות Exposed schemas כנ"ל; בדיקה ש-Connection pooling מופעל (Settings → Database → Connection pooling) ורישום מחרוזת ה-pooler (Transaction mode, פורט 6543).
2. **שלב 1:** הרצת `supabase/proposals/catalog-preview-role/01-role.sql` (טרנזקציה אחת, אידמפוטנטי) דרך `apply_migration` בשם `preview_role_v3`.
3. **שלב 2:** בדיקות SQL בפרודקשן בלבד-קריאה (מתוך ה-MCP כ-postgres): ספירת EXECUTE ל-`dp_preview_ro`, אין `table_privileges`, ACL של הסכמה, 7 SECURITY DEFINER עם `search_path=''`, `anon`/`authenticated` ללא USAGE על `dp_preview`.
4. **שלב 3 (אתה):** קביעת סיסמה לרול בדשבורד (Database → Roles → `dp_preview_ro` → Reset password; **לא** בצ'אט) ושמירת מחרוזת ה-pooler ב-GitHub Secret `DEALPILOT_PREVIEW_DATABASE_URL`.
5. **שלב 4:** `scripts/preview-role-live-check.mjs` מ-GitHub Actions (workflow ידני, מוצג לאישור) — 35 בדיקות: התחברות כרול, קריאה-בלבד, אין superuser, PG17, שבע הפונקציות עונות ללא שדות עמלה/פרטיים, 13 בדיקות שליליות (טבלאות, עמודת עמלה, קליקים, דוחות, auth.users, פונקציות ציבוריות/כתיבה, insert/update/DDL, set role, כתיבה בטרנזקציה read-write), מצאי EXECUTE מדויק, אפס הרשאות טבלה, חיבור שני דרך ה-pooler. הסקריפט נבדק מקומית על PG16 (35/35) ויורץ בפרודקשן רק אחרי שלב 3.
6. **שלב 5:** רק אם הכול עבר — הגדרת `DEALPILOT_PREVIEW_DATABASE_URL` ב-Preview (אין service-role ב-Preview). אחרת Rollback.

## Rollback
`supabase/proposals/catalog-preview-role/99-rollback.sql` (מסיר סכמה והרול; נבדק; מוחק רק מה שיצרנו). כדי לחסום מיידית גם בלי להריץ SQL: איפוס/מחיקת סיסמת הרול בדשבורד.

## סיכונים ומה לא אומת
- חיבור pooler (פורמט שם משתמש `dp_preview_ro.<ref>`) — יבדק בשלב 4 בלבד; לא אומת מכאן.
- `create role` ב-Supabase דרך `postgres` — נתמך בדרך כלל, לא נוסה (supautils). אם יידחה: ליצור את הרול דרך הדשבורד ולהריץ רק את שאר ה-SQL.
- הרול לא נוגע בטבלאות ובפונקציות הקיימות, ולכן האתר הקיים אינו מושפע.
