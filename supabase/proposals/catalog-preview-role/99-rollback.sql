-- Rollback for 01-role.sql (either revision). Removes the role, the wrappers and the policies of revision 1; touches no catalog data.
begin;
drop policy if exists dp_preview_ro_read on public.dp_products;
drop policy if exists dp_preview_ro_read on public.dp_price_snapshots;
drop policy if exists dp_preview_ro_read on public.dp_provider_offers;
drop policy if exists dp_preview_ro_read on public.dp_fit_matches;
drop policy if exists dp_preview_ro_read on public.dp_fit_decisions;
do $$ begin
  if to_regclass('public.dp_product_specs') is not null then execute 'drop policy if exists dp_preview_ro_read on public.dp_product_specs'; end if;
  if to_regclass('public.dp_campaign_announcements') is not null then execute 'drop policy if exists dp_preview_ro_read on public.dp_campaign_announcements'; end if;
end $$;
drop schema if exists dp_preview cascade;
do $$ begin
  if exists (select from pg_roles where rolname = 'dp_preview_ro') then
    execute 'revoke all on all tables in schema public from dp_preview_ro';
    execute 'revoke all on all functions in schema public from dp_preview_ro';
    execute 'revoke all on schema public from dp_preview_ro';
    execute 'drop owned by dp_preview_ro';
    execute 'drop role dp_preview_ro';
  end if;
end $$;
commit;
