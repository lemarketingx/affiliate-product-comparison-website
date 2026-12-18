# Rollback plan (documented, NOT executed)
Only with explicit owner approval and after LEA-AI-TEAM's `collect-supabase.mjs` dealpilot step is disabled; otherwise the daily report loses its click metrics.
1. Pause the dealpilot step in LEA-AI-TEAM `config/jobs.json` / the workflow.
2. `revoke execute on function mona_private.dealpilot_click_summary() from mona_dealpilot_ro;` (same for `..._trends_summary()`).
3. `drop function mona_private.dealpilot_click_summary(); drop function mona_private.dealpilot_click_trends_summary();`
4. `revoke usage on schema mona_private from mona_dealpilot_ro; drop schema mona_private;`
5. `drop role mona_dealpilot_ro;` (after rotating/removing `LEA_DEALPILOT_RO_DB_URL` in the LEA-AI-TEAM Actions secrets).
Restoring: run the three recorded files in order (they are idempotent) and set a new password on the role outside this repo.
