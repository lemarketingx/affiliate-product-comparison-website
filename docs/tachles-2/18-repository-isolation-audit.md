# 18 · בדיקת ערבוב תכל׳ס / מאי פיננסים / FINZO ותוכנית הפרדה

**שורה תחתונה:** נמצא קוד ותשתית של אתר אחר (פורטל שותפי משכנתאות "קשר"/מאי פיננסים) בתוך ריפו תכל׳ס. **לא נמצאה חשיפת מידע בין האתרים בפועל**: הקוד מנותק (404 ב-proxy, אין לקוח Supabase פעיל, `supabaseConfig()` מחזיר `null`), מסד הנתונים של תכל׳ס (`dealpilot`) נקי מסכמות ופונקציות של הפורטל וללא משתמשי Auth, ופרויקט ה-Vercel של FINZO (`mortgai`) לא מכיל אף משתנה של תכל׳ס ולהפך. נשארו סיכונים שאינם בשימוש אבל דורשים סגירה (למטה). הבדיקה בוצעה בקריאה בלבד; לא נקראו ערכי סודות ולא נתוני לקוחות.

## שיטה (מה נבדק בפועל)
- סריקת תוכן הריפו (לא שמות קבצים) לכל `mayfn|kesher|finzo|mortgai|mortgage` ולמזהי שני פרויקטי Supabase של המשכנתאות.
- גרף ייבואים: אילו עמודים/נתיבים מייבאים את רכיבי הפורטל; אילו תלויות (`zod`, `@supabase/ssr`) משמשות רק אותם.
- `proxy.ts`, `next.config.ts`, `vercel.json` (crons, redirects, rewrites), `.github/workflows`, `robots.ts`, `sitemap.ts`, metadata ב-`layout.tsx`.
- כל משתני הסביבה שהקוד קורא (`process.env.*`), בשמות בלבד.
- Supabase (קריאה בלבד, מטא-דאטה בלבד): טבלאות, סכמות, פונקציות ומספר משתמשי Auth בפרויקט `dealpilot`.
- Vercel (קריאה בלבד): רשימת פרויקטים, דומיינים ושמות משתני סביבה (ללא פענוח ערכים) של הפרויקט `mortgai`.

## טבלת רכיבים
| רכיב | שייך ל | בשימוש? | נגיש לציבור? | תלוי ב | מסד נתונים | חשיפה בין אתרים | ניתן להפרדה |
|---|---|---|---|---|---|---|---|
| `/join`, `/setup`, `/sign-in`, `/reset-password`, `/r/[code]`, `/auth/*` | מאי פיננסים | לא | לא: `proxy.ts` מחזיר 404 (נבדק ב-e2e) | `lib/portal-server`, `lib/supabase/*`, `lib/domain` | Supabase של המשכנתאות (דרך `NEXT_PUBLIC_SUPABASE_*`/`supabase/project.json`), אך `supabaseConfig()` קבוע `null` ⇒ אין חיבור | נמוכה: היה פעיל רק אם יוחזר הקוד; מגן אחד (proxy) + ניתוק קוד | כן, בוצע (ענף הבידוד) |
| `/api/portal`, `/api/referrals`, `/api/referral-visit`, `/api/campaign`, `/api/setup`, `/api/website-import` | מאי פיננסים | לא | לא (404 ב-proxy) | כנ״ל; `website-import` מבצע fetch לכתובת חיצונית (SSRF אילו נפתח) | כנ״ל | נמוכה; סיכון SSRF רק אם ייחשף | כן |
| `app/portal.tsx` (אין עמוד `/portal`, הרכיב לא מיובא על ידי אף עמוד), `app/components.tsx`, `app/campaign-editor.tsx` | מאי פיננסים | לא (קוד מת) | לא | `lib/domain`, `lib/demo`, תמונות מ-`mayfn.co.il` | אין | אין | כן |
| `lib/may-brand.ts`, `lib/domain.ts`, `lib/demo.ts`, `lib/auth-paths.ts`, `lib/website-import.ts`, `lib/portal-server.ts`, `lib/supabase/*` | מאי פיננסים | לא בקוד חי | לא | רק הקבצים לעיל | אין (config=null) | אין | כן |
| `supabase/schema.sql`, `campaign.sql` | מאי פיננסים (סכמת `kesher_private`, `partners`, `leads`) | לא | – | – | לא הוחלו על `dealpilot` (אומת) | אין | כן |
| `supabase/project.json` | מאי פיננסים: כתובת + מפתח **publishable** של `kesher-mortgage-partners` (פרויקט מושבת) | לא נקרא על ידי שום קוד | פומבי בגיט | – | פרויקט המשכנתאות | **סיכון תצורה**: הפעלה מחדש של הלקוח הישן תחבר את תכל׳ס לפרויקט הלא נכון | כן, בוצע (הועבר ל-legacy) |
| תלויות `zod`, `@supabase/ssr` | מאי פיננסים בלבד | לא | – | – | – | – | הוסרו מהתלויות החיות |
| `docs/LEGACY-MORTGAGE-README.md`, שורות ב-README/ALIEXPRESS-API-SETUP/DEALPILOT-ROLLOUT | תיעוד היסטורי | – | – | – | – | – | נשאר כתיעוד היסטורי; ההפניה תוקנה |
| `app/globals.css` (סגנונות `.sidebar`, `.may-brand` וכד׳), פונט `Kesher` (שם בלבד לקובץ גופן עברי) | מאי פיננסים (CSS) | נטען בכל עמוד | כן (CSS בלבד, ללא נתונים) | – | – | אין; עומס CSS | **שלב ב׳** (פיצול CSS בזהירות עם בדיקות ויזואליות) |
| `layout.tsx` – `verification.google` | לא ידוע | כן | כן (meta) | – | – | יש לאמת שהטוקן שייך לנכס Search Console של תכל׳ס ולא של אתר אחר | נדרש אימות בעלים |
| `proxy.ts` רשימת `legacy` + `robots.ts` disallow | תכל׳ס (הגנה) | כן | – | – | – | – | נשאר במכוון |

## מסד נתונים של תכל׳ס (`dealpilot`, קריאה בלבד)
- 15 טבלאות, כולן `dp_*`, RLS פעיל בכולן; 54 פונקציות `dp_*`.
- סכמת `kesher_private`: **לא קיימת**. פונקציות פורטל (`portal_snapshot`, `referral_info`, `submit_referral`, `save_campaign`): **לא קיימות**.
- `auth.users`: **0** (אין הזדהות משתמשים; הניהול דרך GitHub OAuth allowlist ב-NextAuth).
- הערה: המיגרציה של שכבת ה-specs/events (`20261213120000`) עדיין לא הוחלה (אין טבלאות `dp_product_specs`), כמתוכנן.

## Vercel / GitHub
- בחשבון Vercel שנגיש לי קיים פרויקט אחד בלבד: `mortgai` (דומיינים `finzo.co.il`, `www.finzo.co.il`). **פרויקט תכל׳ס לא נמצא בחשבון הזה**: אין לי נראות לפריסה, לדומיין ולמשתני הסביבה האמיתיים של תכל׳ס. לא ניתן לאמת מכאן שהריפו הזה אינו מחובר גם ל-`mortgai` (שדה ה-Git של הפרויקט לא הוחזר). **פעולה נדרשת מהבעלים** (ראו סעיף "נדרש מהבעלים").
- משתני הסביבה של `mortgai` (שמות בלבד): `SUPABASE_*`, `SMTP_*`, `RESEND_API_KEY`, `OPENAI_API_KEY`, `MONGODB_URI`, `FINZO_*`, `ADVISOR_*`, `ADMIN_*`, `GA4_*`, `NEXT_PUBLIC_*`. **אין בו** `DEALPILOT_*`, `ALIEXPRESS_*`, `NEXTAUTH_*`, `GITHUB_ID/SECRET`, `CRON_SECRET`. הקוד של תכל׳ס אינו קורא אף אחד מהמשתנים של FINZO (נבדק: `tests/isolation.test.mjs`). אין ערבוב משתנים.
- `.github/workflows`: `ci.yml` ו-`price-refresh.yml` מפנים רק לאתר תכל׳ס ולסוד `DEALPILOT_CRON_SECRET`. אין אוטומציות של אתר אחר.
- `vercel.json`: 4 crons של `/api/cron/catalog` בלבד; אין redirects/rewrites.
- Webhooks: אין webhook נכנס בקוד.
- FINZO: אין אזכור של FINZO/`mortgai` בקוד החי (רק בתיעוד ובכללי CLAUDE.md האוסרים שימוש).

## ממצאים לפי חומרה
1. **בינוני (תצורה):** `supabase/project.json` מצביע לפרויקט `kesher-mortgage-partners` (מושבת). לא נקרא כרגע, אבל מלכודת. → הועבר ל-legacy.
2. **בינוני (הגנה חד-שכבתית):** נתיבי הפורטל ו-`/api/website-import` (fetch לכתובת חיצונית) היו קיימים בבילד ונחסמו רק ב-`proxy.ts`. → הוסרו מהבילד (שכבה שנייה: 404 טבעי).
3. **נמוך:** ~28 שורות CSS של הפורטל נטענות בכל עמוד; תמונות `mayfn.co.il` מוזכרות רק בקוד המת.
4. **לאימות בעלים:** טוקן אימות Google ב-`layout.tsx`; חיבור Git של פרויקטי Vercel; היכן פרויקט הפריסה של תכל׳ס.
5. **אין** חשיפת מידע בין האתרים שאותרה.

## מה בוצע בענף `feature/tachles-repository-isolation`
- `git mv` (היסטוריה נשמרת) של כל קוד הפורטל, הסכמות, הבדיקות וה-README ההיסטורי אל `legacy/mortgage-portal/` (+ `QUARANTINE.md`).
- הוצאת `zod` ו-`@supabase/ssr` מהתלויות החיות; `tsconfig`/ESLint מדלגים על `legacy/`; סקריפט `npm run test:legacy` להרצת בדיקות הפורטל בנפרד (5 בדיקות עוברות).
- `tests/isolation.test.mjs` (4 בדיקות): הקוד החי לא מייבא מ-`legacy/`, לא מכיל הפניות למארחים/פרויקטים/מותגים של אתרים אחרים, קורא רק `DEALPILOT_SUPABASE_*`, ונתיבי הפורטל נשארים 404.
- תג גיבוי: `archive/pre-isolation-2026-12-14` (מקומי בלבד; ה-push של תגיות נחסם) = הקומיט `817feaf`, קצה הענף `feature/tachles-2-discovery-mvp`.

## תוכנית הפרדה מלאה (שלבים)
| שלב | פעולה | סטטוס | אישור נדרש |
|---|---|---|---|
| 1 | הסגרה בתוך הריפו (git mv), ניתוק תלויות ובדיקות הגנה | **בוצע בענף** | מיזוג לענף הראשי: כן |
| 2 | יצירת ריפו נפרד "mortgage-portal" והעתקת `legacy/mortgage-portal` עם היסטוריה (`git filter-repo --subdirectory-filter`) | מוכן, לא בוצע | **כן** (ריפו חדש) |
| 3 | מחיקת `legacy/` מריפו תכל׳ס לאחר אישור שהריפו החדש תקין | ממתין לשלב 2 | **כן** (מחיקה) |
| 4 | פיצול CSS: להוציא את סגנונות הפורטל מ-`globals.css` ולהריץ בדיקות ויזואליות 320–1920 | לא בוצע | לא |
| 5 | תשתית תכל׳ס: פרויקט Vercel ייעודי + דומיין, משתני סביבה `DEALPILOT_*` ב-Vercel של תכל׳ס בלבד, ניתוק חיבור Git של `mortgai` מכל ריפו שאינו שלו | ידני אצל הבעלים | **כן** |
| 6 | פרויקט Supabase: `dealpilot` ייעודי כבר קיים; למחוק/לארכב את `supabase/project.json` ההיסטורי (בוצע) ולסובב מפתחות אם נחשפו | חלקי | סיבוב מפתחות: בעלים |
| 7 | הזדהות: אדמין תכל׳ס = GitHub OAuth allowlist (`DEALPILOT_ADMIN_GITHUB_IDS`); אין משתמשי Auth ב-Supabase | תקין | – |
| 8 | אוטומציות: crons ו-GitHub Actions של תכל׳ס בלבד | תקין | – |

## Rollback
- לפני מיזוג: מחיקת הענף. אחרי מיזוג: `git revert <merge-commit>` מחזיר את כל הקבצים למקומם ואת התלויות (`npm ci`).
- שחזור מלא: `git checkout 817feaf`.
- אין שינוי בתשתית (Vercel/Supabase/DNS) בשלב זה ולכן אין rollback תשתיתי.

## נדרש מהבעלים (לא ניתן מהסביבה)
1. לאשר ריפו נפרד לפורטל (שלב 2) ומחיקה מהריפו הזה (שלב 3).
2. לוודא בלוח Vercel שבו נפרס תכל׳ס: פרויקט ייעודי, Git מחובר לריפו הזה בלבד, ואין חיבור של הריפו הזה ל-`mortgai`.
3. לוודא שטוקן האימות של Google ב-`layout.tsx` שייך לנכס תכל׳ס.
4. אם המפתח ה-publishable של `kesher-mortgage-partners` נחשב רגיש: לסובב אותו (פורסם בהיסטוריית git).
