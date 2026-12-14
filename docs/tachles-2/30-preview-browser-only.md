# 30 · Preview מהדפדפן בלבד (בלי התקנות)

**מצב:** הקוד קיים ב-`.github/workflows/preview-deploy.yml` ו-`.devcontainer/devcontainer.json`, על ענף `feature/tachles-2-discovery-mvp`. **לא רץ עדיין בפועל** (אין לי Vercel token), לכן אין URL. מה שנבדק אצלי: תקינות YAML, ובדיקות העשן של הבילד (noindex, ‎/admin ו-cron חוזרים 404) שהורצו מקומית. מה שלא נבדק: פריסה בפועל ל-Vercel, וריצת pglite בפונקציית Vercel.

## מסלול 1 (מומלץ): GitHub Actions, הכול בדפדפן
1. **טוקן Vercel:** היכנס ל-vercel.com, אחר כך Account Settings → Tokens → Create Token. שם: `tachles-preview`, Scope: החשבון שלך, תפוגה: 7 ימים. העתק (מוצג פעם אחת).
2. **שמירה כ-Secret בגיטהאב:** הריפו → Settings → Secrets and variables → Actions → New repository secret. שם: `VERCEL_TOKEN`, ערך: הטוקן. (אל תשלח אותו בצ׳אט.) אם אתה בתוך Team ב-Vercel, הוסף גם `VERCEL_ORG_ID` עם ה-Team ID (Vercel → Team Settings → General).
3. **הפעלה:** בריפו, החלף לענף `feature/tachles-2-discovery-mvp` (תפריט הענפים). Add file → Create new file, שם `.github/preview-trigger.txt`, תוכן: `go`. Commit directly to the branch `feature/tachles-2-discovery-mvp`. (כל שינוי עתידי בקובץ מפעיל פריסה חדשה.)
   למה לא כפתור "Run workflow": גיטהאב מציג אותו רק לקבצים שנמצאים בענף ברירת המחדל, ואסור לשנות אותו.
4. **מעקב:** לשונית Actions → הריצה `preview-deploy` → ה-Summary מציג את כתובת ה-Preview. הפריסה נפתחת רק אחרי כניסה לחשבון Vercel (Vercel Authentication).
5. הפרויקט `tachles-preview` נוצר אוטומטית ואינו מחובר ל-Git, ולכן לא ייפרס אוטומטית מ-main.

מה ה-Workflow אוכף (ובודק, לא רק מבטיח): מסרב ל-main/master; לא קורא משתני סביבה שמורים (`vercel pull` לא מורץ); רק `DEALPILOT_DEMO_MODE=1`; מוחק crons מהעותק; בדיקות עשן לפני העלאה (noindex, ‎/admin ‎404, ‎/api/cron ‎404); מגדיר Vercel Authentication דרך ה-API; אחרי הפריסה נכשל אם בקשה אנונימית מחזירה 200.

## מסלול 2: GitHub Codespaces (גיבוי, בכפוף למכסה חינמית)
הריפו → Code → Codespaces → Create codespace on `feature/tachles-2-discovery-mvp`. הקובץ `.devcontainer` בונה את הדמו ומריץ אותו בפורט 3000 **פרטי** (נגיש רק לחשבון שלך). מכסה חינמית: כ-120 שעות-ליבה בחודש לחשבון אישי (בדוק את החשבון שלך ב-github.com/settings/billing; אם המכסה או הרשאה נחסמו, מסלול 1 הוא העיקרי). מכונה של 2 ליבות צורכת 2 שעות-ליבה לכל שעה. לעצור כשלא בשימוש. נתוני הדמו סינתטיים, בלי סודות.

## מה לא נבדק ומה הסיכון
- **pglite על Vercel serverless:** הדמו רץ מקומית ובאקשן CI, אך לא נבדק כפונקציה ב-Vercel. אם הפריסה נכשלת בזמן ריצה, התיקון הוא להריץ את הדמו ב-Codespaces (מסלול 2).
- **Hobby:** Vercel Authentication על Preview זמין בחשבון חינמי; ה-Workflow בודק זאת בפועל אחרי הפריסה.
