-- Rollback for 20261214120000_commission_imports.sql. Drops imported commission data: export first.
begin;
drop function if exists public.dp_commission_dashboard(jsonb);
drop function if exists public.dp_commission_import_errors(jsonb);
drop function if exists public.dp_commission_history(jsonb);
drop function if exists public.dp_commission_existing(jsonb);
drop function if exists public.dp_commission_import(jsonb);
drop function if exists public.dp_click_engine(text);
drop table if exists public.dp_commission_events;
drop table if exists public.dp_commissions;
drop table if exists public.dp_commission_imports;
commit;
