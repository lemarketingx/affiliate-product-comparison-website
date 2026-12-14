# 21. MONA report: source of the `mona_private` schema (2026-12-14, read-only)

**Bottom line:** `mona_private` is intentional and in use. It is the least-privilege reporting interface of the AI team (repo `lemarketingx/LEA-AI-TEAM`). Do not delete or change it.

## Evidence
| Question | Answer | Source |
|---|---|---|
| Who uses the two functions | `scripts/collect-supabase.mjs` in LEA-AI-TEAM ("MONA replacement, deterministic"), run by `.github/workflows/qa-daily.yml` | repo read |
| Which role | `mona_dealpilot_ro` (login role, not superuser). EXECUTE only on `dealpilot_click_summary()` and `dealpilot_click_trends_summary()`; USAGE on schema `mona_private`; **no SELECT** on `dp_click_events` | DB role/grant query |
| What the functions return | aggregate counts only (`tracked_clicks_total/30d`, `clicked_products_30d`, `clicks_last7d`), `SECURITY DEFINER`, `search_path=''`, `is_test IS FALSE` filter. No product ids, IPs or users | `pg_get_functiondef` |
| Public exposure | `anon`, `authenticated`, `public`: no schema usage, no EXECUTE | earlier grant query |
| Created | 3 migrations in the database history, versions `20261119081955` … `20261202073700` (`mona_private_aggregate_reader_dealpilot`, `mona_dealpilot_click_trends_private`, `exclude_test_clicks_from_mona_aggregates`) | `supabase_migrations` |
| Still needed | yes: feeds the daily report "clicks without test flag, 30d / 7d" (latest value 27 / 3 on 2026-12-13) | LEA-AI-TEAM `reports/latest.md` |
| Part of the existing reporting system | yes | AGENTS.md: NOVA/MONA → GSC/GA4/conversions via GitHub Actions collectors |
| Missing migrations in this repo | **yes**: the 3 migrations were applied outside this repo. They should be recorded here as documentation (not re-applied) | `supabase/migrations` has none |
| n8n | `config/jobs.json` marks the n8n workflow "ORION + NOVA + MONA + SPARK" as **stopped**; replaced by the GitHub Actions collectors. No n8n access from this session (MCP failed to connect) | repo read |

## Notes
- The repo's agent folders are atlas, nexus, pixel, qa, sentinel, turbo, vega; ORION/NOVA/MONA/SPARK appear only as the stopped n8n job and in AGENTS.md. Naming differs from the team list in the brief; not a problem, but worth aligning.
- The same schema also contains FINZO functions in the **FINZO** database (`finzo_business_summary`, `may_pipeline_summary`); they are not in the TACHLES database, as verified (only the two click functions exist here).
- Risks: (1) a login role exists on the TACHLES database; its password is a secret in the LEA-AI-TEAM Actions secrets (`LEA_DEALPILOT_RO_DB_URL`), never in this repo. (2) The migrations are unversioned here: a rebuilt database would lose the schema and the daily report would fail silently.
- Recommended (needs approval, not done): add the three migrations to `supabase/migrations` as idempotent files marked "already applied in production", plus a test that the role has no table SELECT.
