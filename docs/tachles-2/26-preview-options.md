# 26 · Preview: כל האפשרויות ומה שנבדק

**שורה תחתונה:** האפשרות המומלצת היא Vercel CLI מהמחשב שלך עם **פרויקט שנוצר בלי Git** (`vercel project add`). היא לא תלויה בבחירת ענף. שאר האפשרויות מוכנות כגיבוי. מהסביבה שלי אי אפשר לגשת ל-Vercel (חסום), ולכן **אף אחת מהן לא הורצה ב-Vercel בפועל**. מה שנבדק מקומית מסומן.

| # | אפשרות | נדרש ממך | מה נבדק | סיכון |
|---|---|---|---|---|
| A | **CLI + פרויקט בלי Git** (מומלץ) | טרמינל, `vercel login` | בניית דמו ושרת דמו עולים מקומית עם `DEALPILOT_DEMO_MODE=1` בלבד; 9 עמודי הליבה מחזירים 200 | pglite על serverless לא נבדק |
| B | GitHub Actions ידני (`preview-deploy.yml`) | 3 secrets בריפו | YAML תקין; מסרב ל-`main`; רק `vercel deploy` בלי `--prod`; `vercel pull --environment=preview` | הרשאות ה-token; לא הורץ |
| C | חיבור Git אחרי הגדרת הגנה | הגדרות פרויקט | לא נבדק | Production Branch יישאר `main`: ראו למטה |
| D | הדגמה מקומית | `npm`, Node 22 | נבדק: `npm run build:demo && npm run start:demo` | אין כתובת ציבורית |

## A. CLI עם פרויקט בלי חיבור Git (מומלץ)
הדבק בטרמינל, אחד אחרי השני:
```bash
npm i -g vercel && vercel login
git clone --branch feature/tachles-2-discovery-mvp --single-branch https://github.com/lemarketingx/affiliate-product-comparison-website.git src
mkdir tachles-preview && git -C src archive HEAD | tar -x -C tachles-preview && cd tachles-preview
node -e "const f='vercel.json',j=JSON.parse(require('fs').readFileSync(f));delete j.crons;require('fs').writeFileSync(f,JSON.stringify(j,null,2))"
vercel project add tachles-preview
vercel link --yes --project tachles-preview
vercel deploy --build-env DEALPILOT_DEMO_MODE=1 --env DEALPILOT_DEMO_MODE=1
```
`vercel project add` יוצר פרויקט ריק **בלי Git**. אין `.git` בתיקייה, אז גם `link` לא מחבר ריפו. `vercel deploy` בלי `--prod` הוא Preview. הכתובת מוגנת כברירת מחדל (Vercel Authentication): רק אתה רואה אותה. אל תשנה את ענף ברירת המחדל ואל תיגע בפרויקט של FINZO.
אם `vercel link` שואל על scope, בחר את החשבון הפרטי שלך (לא של FINZO).

## B. GitHub Actions (גיבוי)
1. הרץ את A עד `vercel link`, ואז `cat .vercel/project.json` (שני מזהים: `orgId`, `projectId`; אינם סודות מסוכנים כמו token אך אל תפרסם אותם).
2. ב-Vercel > Account Settings > Tokens צור token. 3. בריפו GitHub > Settings > Secrets and variables > Actions הוסף `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`. 4. Actions > preview-deploy > Run workflow > בחר את הענף `feature/tachles-2-discovery-mvp`. ה-workflow מסרב לרוץ על `main`.
החשבון שמריץ אותו הוא החשבון שלך: אני לא יצרתי secrets ולא הפעלתי אותו.

## C. חיבור Git לפרויקט אחרי שנוצר (לא נבדק)
ב-Vercel > הפרויקט > Settings > Git > Connect, ואז **לפני** שמשהו נפרס: Settings > Git > Ignored Build Step > Custom: `[ "$VERCEL_GIT_COMMIT_REF" = "feature/tachles-2-discovery-mvp" ] && exit 1 || exit 0` (בונה רק את ענף הפיתוח ומדלג על `main`). הענף שאינו Production Branch נפרס כ-Preview. סיכון: אם ההגדרה לא נשמרה, `main` ייפרס כ-Production בפרויקט הזה. לכן A עדיף.

## D. הדגמה מקומית (נבדקה)
```bash
npm ci
npm run build:demo
npm run start:demo
```
נפתח ב-`http://localhost:3000`. אין חיבור לרשת, למסד, ל-OAuth או לסודות. כל מוצר מסומן "הדגמה".
