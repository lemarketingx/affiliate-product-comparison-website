# MONA recorded migrations (TACHLES database)

**Record only.** These files document objects that already exist in the TACHLES Supabase project. They are deliberately **outside** `supabase/migrations/` and use the `.sql.txt` extension so no tool or test can apply them by accident. Nothing here was run, changed or recreated by this work. Owner approval for documentation: 2026-12-14.

| Item | Detail |
|---|---|
| Schema | `mona_private` (not exposed to anon/authenticated/public) |
| Functions | `dealpilot_click_summary()` → total / 30-day clicks, clicked products 30 d; `dealpilot_click_trends_summary()` → last 7 d, previous 30 d. Both `SECURITY DEFINER`, `search_path=''`, only `is_test IS FALSE` rows, counts only |
| Role | `mona_dealpilot_ro`: login, no superuser/createdb/createrole/replication, no password stored here; USAGE on the schema, EXECUTE on the two functions, no table SELECT |
| Depends on | `public.dp_click_events(created_at, product_id, is_test)` from this repo's migrations. Renaming/removing those columns breaks the functions (and the daily report) |
| Consumer | repo `lemarketingx/LEA-AI-TEAM`: `scripts/collect-supabase.mjs`, env secret `LEA_DEALPILOT_RO_DB_URL`, run daily by `.github/workflows/qa-daily.yml`; output in `reports/` |
| Origin | three migrations applied through the Supabase migration history (not through this repo): see the three `.sql.txt` files |
| Predecessor | n8n workflow "ORION + NOVA + MONA + SPARK", stopped 2026-12-03 (trial ended), replaced by deterministic collectors |

## Daily collection
GitHub Actions (`qa-daily.yml`) → `collect-supabase.mjs` connects as `mona_dealpilot_ro` → calls the two functions → writes numbers to the daily report. No raw rows, no PII leave the database.

## Security checks
`security-checks.sql.txt` (read-only). Last verified 2026-12-14 through the Supabase MCP: role has no SELECT on `dp_click_events`; EXECUTE only on the two functions; anon/authenticated/public none.

## Rollback
`rollback-plan.md` (not executed; needs approval).

## Guard
`tests/recorded-migrations.test.mjs` fails if any file from this folder appears in `supabase/migrations/` or if a `.sql` file appears in this folder.
