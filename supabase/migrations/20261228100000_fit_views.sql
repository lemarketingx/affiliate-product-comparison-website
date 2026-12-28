-- Anonymous views of TACHLES FIT pages (/go/fit, /go/fit/<brand>/<model>), so visits and purchase clicks can be
-- compared per model. Same privacy rules as before: daily counts only. Both functions are replaced in place; the
-- grants from 20261203200000_release_kpis.sql stay.
alter table public.dp_page_views drop constraint if exists dp_page_views_page_check;
alter table public.dp_page_views add constraint dp_page_views_page_check
  check (page ~ '^/go(/ksp/(home|israel|deals|search|brand)|/fit(/[a-z0-9-]+/[a-z0-9-]+)?)?$');

create or replace function public.dp_record_view(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare pg text := p->>'page'; pid text := coalesce(p->>'product_id', '');
begin
  if pg is null or pg !~ '^/go(/ksp/(home|israel|deals|search|brand)|/fit(/[a-z0-9-]+/[a-z0-9-]+)?)?$' then raise exception 'INVALID_PAGE'; end if;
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
        -- FIT clicks carry the accessory kind; views are per model, so the kind is dropped before joining.
        full join (select regexp_replace(page, '^(/go/fit/[^/]+/[^/]+)/.*$', '\1') page, count(*) clicks from c
          where page in ('/go', '/go/ksp/home', '/go/ksp/israel', '/go/ksp/deals', '/go/ksp/search', '/go/ksp/brand')
             or page = '/go/fit' or page like '/go/fit/%' group by 1) cc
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
