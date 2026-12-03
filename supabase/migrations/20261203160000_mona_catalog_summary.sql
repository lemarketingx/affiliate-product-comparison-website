-- MONA / LEA reporting: catalog size by provider and status, aggregates only.
-- NOT APPLIED to production yet (owner approval required).
-- No product row, title, price, URL or commission leaves this function: only counts.
-- Executable only by the read-only reporting role mona_dealpilot_ro (when it exists);
-- never by public, anon or authenticated.

create schema if not exists mona_private;
revoke all on schema mona_private from public, anon, authenticated;

-- visible_on_storefront: KSP rows the public listing would show now (published, price > 0,
-- price refreshed within p_pause_days, same rule as dp_offers_public_page). For AliExpress it is
-- null: visibility there also depends on the price-age policy in the app, so it is not claimed here.
create or replace function mona_private.dealpilot_catalog_summary(p_pause_days integer default 14)
returns table(provider text, status text, products bigint, visible_on_storefront bigint, measured_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with args as (select greatest(1, least(coalesce(p_pause_days, 14), 365)) as pause_days)
  select x.provider, x.status, x.products, x.visible_on_storefront, now()
  from (
    select 'aliexpress'::text as provider, p.status, count(*) as products, null::bigint as visible_on_storefront
    from public.dp_products p
    group by p.status
    union all
    select o.provider, o.status, count(*),
      count(*) filter (where o.status = 'published' and o.price > 0
        and coalesce(o.verified_at, o.observed_at) >= now() - make_interval(days => a.pause_days))
    from public.dp_provider_offers o cross join args a
    group by o.provider, o.status
  ) x
  order by x.provider, x.status
$$;

revoke all on function mona_private.dealpilot_catalog_summary(integer) from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'mona_dealpilot_ro') then
    execute 'grant usage on schema mona_private to mona_dealpilot_ro';
    execute 'grant execute on function mona_private.dealpilot_catalog_summary(integer) to mona_dealpilot_ro';
  end if;
end $$;
