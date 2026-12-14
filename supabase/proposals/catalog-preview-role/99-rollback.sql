-- Rollback for 01-role.sql. Removes the role and its policies; touches no data.
begin;
drop policy if exists dp_preview_ro_read on public.dp_products;
drop policy if exists dp_preview_ro_read on public.dp_price_snapshots;
drop policy if exists dp_preview_ro_read on public.dp_provider_offers;
drop policy if exists dp_preview_ro_read on public.dp_fit_matches;
drop policy if exists dp_preview_ro_read on public.dp_fit_decisions;
drop policy if exists dp_preview_ro_read on public.dp_product_specs;
drop policy if exists dp_preview_ro_read on public.dp_campaign_announcements;
revoke all on all tables in schema public from dp_preview_ro;
revoke all on all functions in schema public from dp_preview_ro;
revoke all on schema public from dp_preview_ro;
drop role if exists dp_preview_ro;
commit;
