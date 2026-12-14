# Search Console: מה כבר קיים, מה לא ידוע, ומה בדיוק לעשות

עודכן 2026-12-13. מקור: הקוד בריפו בלבד. אין לי גישה ל-Search Console, ולכן **לא ידוע** אם הנכס מאומת, אם נשלח Sitemap ומה מצב ההוספה לאינדקס.

## עובדות מהקוד
- `app/layout.tsx` כבר כולל תג אימות Google (`<meta name="google-site-verification">`). פירוש: בעבר נעשה (או לפחות הוכן) אימות בשיטת **HTML tag** לנכס מסוג **קידומת URL**.
- המקור הציבורי הקנוני: `https://affiliate-product-comparison-websit.vercel.app` (`lib/site-url.ts`). בעת מעבר לדומיין עצמאי יש להגדיר `DEALPILOT_SITE_URL` ב-Vercel.
- `/sitemap.xml` ו-`/robots.txt` קיימים; robots חוסם `/admin/`, `/api/`, `/go/`, `/r/` בלבד.
- עמודי TACHLES החדשים (`/start`, `/project/*`, `/check`, `/home`, `/design`) מסומנים `noindex, follow` ואינם ב-sitemap: אין תוכן דל באינדקס עד שתאמץ אותם.

## מה לעשות (על פי המצב)
### א. אם הנכס `https://affiliate-product-comparison-websit.vercel.app/` כבר מופיע ב-Search Console אצלך
1. Search Console, תפריט **Sitemaps**, הוסף: `sitemap.xml`, Submit.
2. **Pages**, בדוק מצב. עמודי TACHLES החדשים אמורים להופיע כ"Excluded by noindex" עד שתחליט לפתוח אותם.

### ב. אם אין נכס, או כשעוברים לדומיין משלך (נכס מסוג Domain, אימות DNS)
- **היכן:** אצל ספק ה-DNS של הדומיין (אם הדומיין נרכש דרך Vercel: Vercel Dashboard, Domains, DNS Records. אחרת ברשם הדומיינים).
- **סוג רשומה:** `TXT`
- **שם (Name/Host):** `@` (שורש הדומיין; בחלק מהספקים משאירים ריק)
- **ערך (Value):** `google-site-verification=<הקוד שמוצג לך ב-Search Console>`. הקוד נוצר רק עבורך, ואני לא יכול לדעת אותו.
- **TTL:** ברירת מחדל.
- **אימות בעלות:** אחרי שהרשומה פורסמה (דקות עד שעות), ב-Search Console לחץ **Verify**.
- אחר כך: הגדר `DEALPILOT_SITE_URL=https://<הדומיין>` ב-Vercel (Environment Variables), פרוס (דורש אישור שלך), ושלח `sitemap.xml` בנכס החדש.

### ג. חלופה בלי DNS (נכס קידומת URL)
בחר "HTML tag" ב-Search Console. אם מקבלים טוקן חדש, צריך להחליף אותו ב-`app/layout.tsx` (שורה `verification`). אפשר גם להעביר אותו למשתנה סביבה; לא עשיתי זאת כדי לא לשנות את ההתנהגות הקיימת ללא בקשה.

## מה לא נעשה
לא חוברתי ל-Search Console (אין הרשאה), לא נשלח Sitemap, לא בוצע שינוי DNS ולא נעשתה פריסה.

## עדכון 2026-12-14: נכס TACHLES בלבד
- טוקן האימות שבקוד הוכנס לריפו הזה, והדומיין הקנוני שלו הוא של TACHLES. **אין לי דרך לאמת מול Google** שהטוקן שייך לנכס שלך. לכן אל תניח שהוא מאומת.
- מעכשיו אפשר להחליף אותו בלי קוד: משתנה סביבה `GOOGLE_SITE_VERIFICATION` ב-Vercel (רק ערך הטוקן, בלי `google-site-verification=`). מצב Preview/Demo לא מוציא תג אימות בכלל.
- **צעדים מדויקים:** 1. פתח https://search.google.com/search-console 2. בחר **Add property** > **URL prefix** והדבק את הכתובת הציבורית של תכל׳ס (לא של FINZO). 3. בחר **HTML tag**, העתק רק את ערך `content` מהתג. 4. ב-Vercel של פרויקט תכל׳ס (לא FINZO): Settings > Environment Variables > `GOOGLE_SITE_VERIFICATION` = הערך, לסביבת Production בלבד, ופרוס (דורש אישור שלך). 5. חזור ל-Search Console ולחץ **Verify**. 6. Sitemaps > `sitemap.xml`.
- אם הנכס כבר מאומת עם הטוקן הקיים: אל תשנה כלום.
- לעולם אל תשתמש בנכס, בטוקן או ברשומת DNS של FINZO.
