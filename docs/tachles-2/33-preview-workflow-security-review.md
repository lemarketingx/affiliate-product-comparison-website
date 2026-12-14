# 33 · סקירת אבטחה: `.github/workflows/preview-deploy.yml` (2026-12-15)

**מסקנה:** הוחלף הקובץ בגרסה מחודשת לפי הסקירה. **לא הגדרת עדיין VERCEL_TOKEN: אפשר להגדיר אותו רק אחרי שתעבור על הטבלה.** מה לא נבדק בפועל: הריצה מול Vercel (אין לי טוקן), ושמות שדות ה-REST של Vercel (`ssoProtection`, `link`, `target`) נכתבו לפי התיעוד הידוע לי ולא אומתו חיים. הלוגיקה עצמה נבדקה ביחידה (`tests/preview-guard.test.mjs`, 6 בדיקות). אם שדה בשם אחר, ה-Guard ייכשל סגור (לא יעלה כלום).

| דרישה | מצב בגרסה החדשה |
|---|---|
| הרשאות מינימליות | `permissions: contents: read` בלבד. אין `write`, אין `id-token` |
| טוקן רק בפריסה | `VERCEL_TOKEN` מוזרק רק ל-3 צעדים שפונים ל-Vercel (guard, deploy, verify-deployment). ג׳וב `verify` (התקנת תלויות ובילד) **ללא סודות**; התקנת CLI ו-clone ללא טוקן |
| גרסת CLI מקובעת | `vercel@69.1.0` (משתנה `VERCEL_CLI`) |
| Actions מקובעות | **אין שום Action חיצוני**, גם לא `actions/checkout`: ה-clone נעשה ב-`git` עם כותרת זמנית (מוסתרת ב-mask) והגרסה מקובעת ל-`$GITHUB_SHA`. ה-runner מקובע ל-`ubuntu-24.04`. לא יכולתי למשוך SHA של Actions (אין לי גישה לריפואים אחרים), ולכן בחרתי להסיר אותן במקום להמציא ערכים |
| אין חשיפת סודות בלוגים | הטוקן לא מודפס; הוא משמש כמשתנה סביבה (לא ארגומנט בשורת פקודה); נגזרות ה-clone מוסתרות ב-`::add-mask::`; ה-Guard מדפיס רק סטטוסים |
| אין גישה ל-FINZO | שם פרויקט עם `finzo`/`mortgai`/`kesher`/`mortgage` נדחה; הטוקן חייב להתאים ל-`VERCEL_EXPECTED_SCOPE`; אין שימוש בסודות אחרים |
| אימות חשבון ופרויקט | ה-Guard קורא `/v2/user` ו-`/v2/teams`, משווה ל-`VERCEL_EXPECTED_SCOPE` (משתנה ריפו, לא סוד), ויוצר/מאמת את הפרויקט |
| פרויקט `tachles-preview` קיים | נעשה בו שימוש **רק** אם: אין חיבור Git, הוא מסומן במשתנה `TACHLES_PREVIEW_PROJECT=1`, ואין בו אף משתנה סביבה מלבד הסימון ו-`DEALPILOT_DEMO_MODE`. פרויקט קיים שלא מסומן נדחה (מחק אותו או הוסף את הסימון בעצמך) |
| ענף מדויק | `if: github.ref == 'refs/heads/feature/tachles-2-discovery-mvp'` ברמת הג׳וב, ובדיקה שנייה בתוך ה-Guard (נבדק ביחידה: main, master, ענף דומה, tag, PR: נדחים). שליפת הקוד מוצמדת ל-SHA |
| בלי פרודקשן | `vercel deploy --target=preview`, בלי `--prod`; אחרי הפריסה ה-API נקרא ואם `target` אינו preview הריצה נכשלת |
| בלי Cron | `crons` נמחק מהעותק שמועלה, ונבדק שאינו קיים |
| **הגנת גישה לפני ההעלאה** | הפרויקט נוצר כבר עם `ssoProtection`; בפרויקט קיים מתבצע PATCH; ואז **קריאה חוזרת וחובה** שההגנה פעילה לפני הצעד שמעלה. נכשל סגור. בדיקת "בקשה אנונימית ≠ 200" נשארה רק כבדיקה שנייה |
| בלי מסד ייצור / סודות | נשלח רק `DEALPILOT_DEMO_MODE=1`; `vercel pull` לא רץ; ה-Guard חוסם פרויקט שיש בו משתני סביבה נוספים (כי Vercel היה מזריק אותם לבילד) |
| ניקוי | צעדי `always()` מוחקים את תיקיית העבודה וקבצי ה-CLI; ה-runner זמני ונהרס |

## נקודות שנשארו פתוחות (שקיפות)
- צעד `npm ci` בג׳וב `verify` מריץ סקריפטי lifecycle של התלויות, אבל ללא סודות בג׳וב. בג׳וב `deploy` לא מותקנות תלויות הפרויקט.
- `@vercel`-CLI ההתקנה היא `npm i -g` מהרגיסטרי הציבורי בגרסה מקובעת; אין אימות hash.
- הרשאות הטוקן: טוקן Vercel הוא ברמת חשבון. הקטנה אפשרית רק בצד Vercel (Team scope). לכן תפוגה קצרה והסרה אחרי השימוש (להלן).

## הגדרה (רק אחרי אישורך)
1. Settings → Secrets and variables → Actions → **Variables** → New repository variable: `VERCEL_EXPECTED_SCOPE` = שם המשתמש/ה-slug של הצוות ב-Vercel.
2. **Secrets** → `VERCEL_TOKEN` (Vercel → Account Settings → Tokens, Scope: החשבון/הצוות הנכון בלבד, תפוגה 1-7 ימים).
3. צור `.github/preview-trigger.txt` בענף.

## ביטול הטוקן אחרי השימוש
1. Vercel → Account Settings → Tokens → ליד `tachles-preview` לחץ Delete (הטוקן נפסל מיד).
2. GitHub → Settings → Secrets and variables → Actions → `VERCEL_TOKEN` → Remove.
3. אם יש חשד לחשיפה: בצע את שניהם מיד, ובדוק ב-Vercel → Activity שאין פריסות או פרויקטים שלא יצרת.
