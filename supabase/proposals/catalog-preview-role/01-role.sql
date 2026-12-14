-- PROPOSAL, NOT A MIGRATION. Lives outside supabase/migrations on purpose so no tool applies it by accident.
-- Read-only role for CATALOG PREVIEW. It has no table privileges beyond named columns, RLS policies that show
-- only publicly visible rows, EXECUTE on read-only (STABLE) functions only, and no password in this file.
-- Apply only after the owner has reviewed docs/tachles-2/24-catalog-preview-role.md and approved in writing.
begin;

do $$ begin
  if not exists (select from pg_roles where rolname = 'dp_preview_ro') then
    create role dp_preview_ro login nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls connection limit 10;
  end if;
end $$;
-- The owner sets the password in the Supabase dashboard (never in a file): alter role dp_preview_ro password '...';
alter role dp_preview_ro set default_transaction_read_only = on;
alter role dp_preview_ro set statement_timeout = '8s';
alter role dp_preview_ro set idle_in_transaction_session_timeout = '10s';
alter role dp_preview_ro set search_path = public;

-- Start from nothing, whatever was inherited or granted to PUBLIC on this schema's objects.
revoke all on all tables in schema public from dp_preview_ro;
revoke all on all sequences in schema public from dp_preview_ro;
revoke all on all functions in schema public from dp_preview_ro;
revoke all on schema public from dp_preview_ro;
grant usage on schema public to dp_preview_ro;

-- Column-level SELECT: public catalog facts only. commission_rate is granted because dp_catalog() selects it (the provider's
-- published rate for the listing, not revenue). No link-check detail, discovery term, margins or private notes.
grant select (source, product_id, title, title_language, brand, supplier_brand, shop_name, category_slug, category_label, image, images,
  product_url, affiliate_url, orders, positive_feedback, commission_rate, status, first_published_at, last_seen_at, price, currency, price_field, price_method,
  sku_id, price_observed_at, link_status, link_checked_at, video_url, manual_unpublished, reject_reasons, price_missing_count)
  on public.dp_products to dp_preview_ro;
grant select (id, source, product_id, observed_at, method, run_id, sku_id, price_field, price, currency, fields) on public.dp_price_snapshots to dp_preview_ro;
grant select (provider, external_id, sku, name, brand, model, category, price, list_price, currency, affiliate_url, image_url, data_source,
  observed_at, verified_at, status, published_at, updated_at, tc_category, discount_pct, search) on public.dp_provider_offers to dp_preview_ro;
grant select (product_id, model, level, method, kinds, matched_at, evidence, source_url, checked_at) on public.dp_fit_matches to dp_preview_ro;
grant select (product_id, model, decision, kinds, origin, note, decided_at) on public.dp_fit_decisions to dp_preview_ro;
grant select (id, source, product_id, manufacturer, brand, model, mpn, gtin, category, subcategory, attrs, dimensions, package_contents,
  requires, limitations, source_kind, source_url, verified_at, status) on public.dp_product_specs to dp_preview_ro;
grant select (id, title, first_day, last_day, time_zone, source_url) on public.dp_campaign_announcements to dp_preview_ro;

-- RLS: tables already have RLS on with no policy (only the service role gets in). These add rows for this role only.
-- dp_products includes 'rejected' rows because TACHLES FIT lists third-party parts rejected only for brand/sales.
drop policy if exists dp_preview_ro_read on public.dp_products;
create policy dp_preview_ro_read on public.dp_products for select to dp_preview_ro
  using (status in ('published', 'rejected') and manual_unpublished is not true);
drop policy if exists dp_preview_ro_read on public.dp_price_snapshots;
create policy dp_preview_ro_read on public.dp_price_snapshots for select to dp_preview_ro
  using (exists (select 1 from public.dp_products p where p.source = dp_price_snapshots.source and p.product_id = dp_price_snapshots.product_id
    and p.status in ('published', 'rejected') and p.manual_unpublished is not true));
drop policy if exists dp_preview_ro_read on public.dp_provider_offers;
create policy dp_preview_ro_read on public.dp_provider_offers for select to dp_preview_ro using (status = 'published');
drop policy if exists dp_preview_ro_read on public.dp_fit_matches;
create policy dp_preview_ro_read on public.dp_fit_matches for select to dp_preview_ro using (true);
drop policy if exists dp_preview_ro_read on public.dp_fit_decisions;
create policy dp_preview_ro_read on public.dp_fit_decisions for select to dp_preview_ro using (true);
drop policy if exists dp_preview_ro_read on public.dp_product_specs;
create policy dp_preview_ro_read on public.dp_product_specs for select to dp_preview_ro using (status in ('verified', 'unverified'));
drop policy if exists dp_preview_ro_read on public.dp_campaign_announcements;
create policy dp_preview_ro_read on public.dp_campaign_announcements for select to dp_preview_ro using (true);

-- EXECUTE only on the read-only functions the preview uses. Every one is STABLE (checked by the test).
grant execute on function public.dp_catalog(jsonb), public.dp_price_history(jsonb), public.dp_offers_public_page(jsonb),
  public.dp_offers_public_facets(jsonb), public.dp_fit_candidates(jsonb), public.dp_fit_decisions_list(jsonb), public.dp_active_campaign(jsonb)
  to dp_preview_ro;
-- Pure helper (IMMUTABLE, no table access) called by dp_offers_public_page / dp_offers_public_facets.
grant execute on function public.dp_offer_query(jsonb) to dp_preview_ro;
commit;
