# Separation record
- Source: `lemarketingx/affiliate-product-comparison-website`, branch `feature/tachles-repository-isolation`, folder `legacy/mortgage-portal/` (moved there with history; rollback point `817feaf` in the source).
- Copied: app/, lib/, supabase/*.sql, tests/, README. Not copied: `supabase/project.json` (project reference + key), any customer/lead data (none existed in the repo), any secrets (none found; grep for JWT/`sb_`/`sk-` patterns negative), TACHLES and FINZO code.
- The source repository keeps its `legacy/` folder until the owner approves the removal after this repository has been reviewed.
- Do not connect this project to the TACHLES (`dealpilot`) or FINZO (`mortgai`) Supabase projects or Vercel projects.

## How the owner publishes it (GitHub integration used by the session may not create repositories: 403)
```sh
gh repo create may-finance-partner-portal --private
cd exports/may-finance-partner-portal && git init -b main && git add -A && git commit -m "Initial import from TACHLES legacy folder"
git remote add origin git@github.com:<owner>/may-finance-partner-portal.git && git push -u origin main
```
Check afterwards that the repository is private and that no `.env` file exists.
