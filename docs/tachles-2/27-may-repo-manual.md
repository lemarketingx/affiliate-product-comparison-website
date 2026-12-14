# 27 · יצירת הריפו הפרטי של May Financial (ידני, 3 דקות)

**שורה תחתונה:** יצירת ריפו מהכלים המחוברים נחסמת (403), ולכן צריך ליצור אותו ידנית. החבילה מוכנה בענף `feature/tachles-repository-isolation` בתיקייה `exports/may-finance-partner-portal/`. לא הועתקו סודות, מידע אישי או נתוני לקוחות. שום קוד לא נמחק מ-TACHLES.

## 1. יצירת הריפו
פתח: https://github.com/new?name=may-finance-partner-portal&visibility=private
- Owner: החשבון שלך (`lemarketingx`). Repository name: `may-finance-partner-portal`. **Private**.
- **אל תסמן** Add a README, .gitignore או license (הריפו חייב להיות ריק).
- Create repository. אין עלות (ריפו פרטי חינמי).

## 2. העלאת החבילה (מהטרמינל שלך)
```bash
git clone --branch feature/tachles-repository-isolation --single-branch https://github.com/lemarketingx/affiliate-product-comparison-website.git iso-src
```
```bash
cp -r iso-src/exports/may-finance-partner-portal ./may-finance-partner-portal && cd may-finance-partner-portal
```
```bash
git init -b main && git add -A && git commit -m "Initial import from TACHLES legacy folder"
```
```bash
git remote add origin https://github.com/lemarketingx/may-finance-partner-portal.git && git push -u origin main
```

## 3. בדיקות אחרי ההעלאה
- Settings > General: **Visibility = Private**.
- אין קובץ `.env` (רק `.env.example` עם שמות). בדיקה: `git ls-files | grep -i "\.env"` צריך להחזיר רק `.env.example`.
- אל תחבר את הריפו לפרויקט Supabase או Vercel של TACHLES או של FINZO.

## 4. מה נשאר
קוד התיק ב-`legacy/mortgage-portal/` ב-TACHLES **לא נמחק** ולא יימחק לפני שתאשר שהריפו החדש תקין. הענף `feature/tachles-repository-isolation` עדיין לא ממוזג ל-`main` (דורש אישור).
