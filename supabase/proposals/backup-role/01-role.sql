-- PROPOSAL, NOT APPLIED. Read-only role for the periodic logical backup (pg_dump --data-only on an explicit table list).
-- Needs owner approval before it is created in production. Password is set by the owner in the Supabase dashboard, never in git.
begin;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'dp_backup_ro') then
    create role dp_backup_ro login nosuperuser nocreatedb nocreaterole noinherit nobypassrls connection limit 2;
  end if;
end $$;
alter role dp_backup_ro set default_transaction_read_only = on;
alter role dp_backup_ro set statement_timeout = '120s';
alter role dp_backup_ro set idle_in_transaction_session_timeout = '30s';
grant usage on schema public to dp_backup_ro;
-- Only tables that exist today and hold data that cannot be rebuilt from a provider call. Add new tables here on purpose.
grant select on public.dp_provider_offers, public.dp_fit_decisions, public.dp_fit_matches, public.dp_click_events, public.dp_page_views,
  public.dp_provider_reports, public.dp_offer_log, public.dp_campaign_announcements, public.dp_fit_events, public.dp_term_cursors,
  public.dp_import_runs, public.dp_import_events to dp_backup_ro;
-- Rebuildable from discover/price jobs, backed up less often: products and price history.
grant select on public.dp_products, public.dp_price_snapshots to dp_backup_ro;
commit;
