-- Rollback for 20261214120000_commission_imports.sql. NON-DESTRUCTIVE: imported commission data is MOVED to schema dp_archive
-- (same rows, same indexes), never dropped. It stays unreachable to the API roles. If dp_archive already holds tables of these
-- names (an earlier rollback) this fails on purpose instead of overwriting them: rename or export the old ones first.
-- To bring the data back after re-applying the migration run 20261214120000_commission_imports.restore.sql.
begin;
create schema if not exists dp_archive;
revoke all on schema dp_archive from public, anon, authenticated;
drop function if exists public.dp_commission_dashboard(jsonb);
drop function if exists public.dp_commission_import_errors(jsonb);
drop function if exists public.dp_commission_history(jsonb);
drop function if exists public.dp_commission_existing(jsonb);
drop function if exists public.dp_commission_import(jsonb);
drop function if exists public.dp_click_engine(text);
alter table if exists public.dp_commission_events set schema dp_archive;
alter table if exists public.dp_commissions set schema dp_archive;
alter table if exists public.dp_commission_imports set schema dp_archive;
revoke all on all tables in schema dp_archive from public, anon, authenticated;
commit;
