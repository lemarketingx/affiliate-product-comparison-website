-- Owner release decisions 2026-12-03:
-- 1. A previous price is shown only as a plausible discount. A KSP list price more than 4x the price (a discount
--    above 75%) cannot be verified from here, so the storefront shows the current price only. list_price is kept.
-- 2. Anonymous, aggregated listing views (no IP, cookie or user agent) so the admin can show click-through rate.
-- 3. One admin performance report: clicks per day and provider, CTR per source page, commission revenue and
--    conversion from provider-reported orders only, products without images and prices about to expire.

-- 1 ---------------------------------------------------------------------------------------------
drop index if exists public.dp_provider_offers_pub_disc_idx;
alter table public.dp_provider_offers drop column if exists discount_pct;
alter table public.dp_provider_offers add column discount_pct integer generated always as (
  case when list_price > price and price > 0 and list_price <= price * 4
    then floor((1 - price / list_price) * 100)::integer end) stored;
create index if not exists dp_provider_offers_pub_disc_idx on public.dp_provider_offers (provider, status, discount_pct desc nulls last);

-- 2 ---------------------------------------------------------------------------------------------
create table if not exists public.dp_page_views (
  day date not null,
  page text not null check (page ~ '^/go(/ksp/(home|israel|deals|search|brand))?$'),
  product_id text not null default '' check (product_id = '' or product_id ~ '^[0-9]{4,24}$'),
  views integer not null default 0 check (views >= 0),
  primary key (day, page, product_id)
);
alter table public.dp_page_views enable row level security;
revoke all on table public.dp_page_views from public, anon, authenticated;
grant select, insert, update on table public.dp_page_views to service_role;

create or replace function public.dp_record_view(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare pg text := p->>'page'; pid text := coalesce(p->>'product_id', '');
begin
  if pg is null or pg !~ '^/go(/ksp/(home|israel|deals|search|brand))?$' then raise exception 'INVALID_PAGE'; end if;
  if pid <> '' and (pg <> '/go' or pid !~ '^[0-9]{4,24}$') then raise exception 'INVALID_PRODUCT'; end if;
  insert into dp_page_views (day, page, product_id, views) values ((now() at time zone 'Asia/Jerusalem')::date, pg, pid, 1)
    on conflict (day, page, product_id) do update set views = dp_page_views.views + 1;
  return jsonb_build_object('ok', true);
end $$;

-- 3 ---------------------------------------------------------------------------------------------
create or replace function public.dp_performance_report(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  with a as (select greatest(1, least(coalesce((p->>'days')::integer, 30), 365)) as days,
                    greatest(1, least(coalesce((p->>'pause_days')::integer, 14), 365)) as pause_days),
  c as (select e.provider, e.product_id, coalesce(e.page, '/go') as page, e.created_at
        from dp_click_events e where not e.is_test and e.created_at > now() - make_interval(days => (select days from a))),
  v as (select page, product_id, sum(views)::bigint as views from dp_page_views
        where day > (now() at time zone 'Asia/Jerusalem')::date - (select days from a) group by 1, 2),
  r as (select * from dp_provider_reports where coalesce(ordered_at, imported_at) > now() - make_interval(days => (select days from a))),
  pub as (select o.*, coalesce(o.verified_at, o.observed_at) as priced_at from dp_provider_offers o where o.status = 'published')
  select jsonb_build_object(
    'days', (select days from a),
    'clicks_by_day', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'provider', provider, 'clicks', n) order by d, provider) from (
        select (created_at at time zone 'Asia/Jerusalem')::date d, provider, count(*) n from c group by 1, 2) x), '[]'::jsonb),
    'ctr_by_page', coalesce((select jsonb_agg(jsonb_build_object('page', page, 'views', views, 'clicks', clicks) order by clicks desc, views desc) from (
        select coalesce(vv.page, cc.page) page, coalesce(vv.views, 0) views, coalesce(cc.clicks, 0) clicks
        from (select page, sum(views) views from v group by 1) vv
        full join (select page, count(*) clicks from c where page in ('/go', '/go/ksp/home', '/go/ksp/israel', '/go/ksp/deals', '/go/ksp/search', '/go/ksp/brand') group by 1) cc
          on cc.page = vv.page) x), '[]'::jsonb),
    'ctr_by_product', coalesce((select jsonb_agg(jsonb_build_object('product_id', product_id, 'name', name, 'views', views, 'clicks', clicks) order by clicks desc, views desc) from (
        select v.product_id, max(pr.title) name, sum(v.views) views,
          (select count(*) from c where c.provider = 'aliexpress' and c.product_id = v.product_id) clicks
        from v left join dp_products pr on pr.product_id = v.product_id
        where v.page = '/go' and v.product_id <> '' group by 1 order by 4 desc, 3 desc limit 20) x), '[]'::jsonb),
    'revenue', coalesce((select jsonb_agg(jsonb_build_object('provider', provider, 'orders', orders, 'paid_orders', paid_orders,
        'commission_pending', commission_pending, 'commission_paid', commission_paid, 'clicks', clicks) order by provider) from (
        select r.provider, count(*) filter (where r.status <> 'canceled') orders, count(*) filter (where r.status = 'paid') paid_orders,
          coalesce(sum(r.commission) filter (where r.status = 'pending'), 0) commission_pending,
          coalesce(sum(r.commission) filter (where r.status = 'paid'), 0) commission_paid,
          (select count(*) from c where c.provider = r.provider) clicks
        from r group by r.provider) x), '[]'::jsonb),
    'missing_images', jsonb_build_object(
      'published', (select count(*) from pub where image_url is null or image_url !~* '^https://([a-z0-9-]+\.)*ksp\.co\.il/'),
      'held', (select count(*) from dp_provider_offers where status = 'draft' and hold_reason = 'no_image'),
      'items', coalesce((select jsonb_agg(jsonb_build_object('external_id', external_id, 'name', name, 'status', status)) from (
        select external_id, name, status from dp_provider_offers
        where status <> 'disabled' and (image_url is null or image_url !~* '^https://([a-z0-9-]+\.)*ksp\.co\.il/')
        order by status desc, external_id limit 20) x), '[]'::jsonb)),
    'price_expiry', jsonb_build_object(
      'pause_days', (select pause_days from a),
      'expired', (select count(*) from pub where priced_at < now() - make_interval(days => (select pause_days from a))),
      'within_3_days', (select count(*) from pub where priced_at >= now() - make_interval(days => (select pause_days from a))
                          and priced_at < now() - make_interval(days => (select pause_days from a) - 3)),
      'within_7_days', (select count(*) from pub where priced_at >= now() - make_interval(days => (select pause_days from a))
                          and priced_at < now() - make_interval(days => (select pause_days from a) - 7)),
      'oldest_price', (select min(priced_at) from pub where priced_at >= now() - make_interval(days => (select pause_days from a))),
      'first_expiry', (select min(priced_at) + make_interval(days => (select pause_days from a)) from pub
                         where priced_at >= now() - make_interval(days => (select pause_days from a))))
  )
$$;

do $$ declare f text; begin
  foreach f in array array['dp_record_view(jsonb)', 'dp_performance_report(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
