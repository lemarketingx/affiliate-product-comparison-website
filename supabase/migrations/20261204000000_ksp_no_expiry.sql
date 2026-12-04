-- Keep published priced KSP offers visible regardless of price age; admin freshness alerts remain.
create or replace function public.dp_offers_public_page(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  with args as (
    select greatest(1, least(coalesce((p->>'limit')::integer, 48), 100)) as page_size,
      greatest(0, least(coalesce((p->>'offset')::integer, 0), 200000)) as start_at,
      public.dp_offer_query(p) as tsq,
      nullif(p->>'tc', '') as tc, nullif(left(coalesce(nullif(p->>'cat', ''), p->>'category'), 80), '') as cat, nullif(lower(left(p->>'brand', 60)), '') as f_brand,
      (p->>'min')::numeric as min_price, (p->>'max')::numeric as max_price,
      coalesce((p->>'sale')::boolean, false) as sale, coalesce(p->>'sort', 'relevance') as sort,
      nullif(p->>'external_id', '') as external_id,
      greatest(1, least(coalesce((p->>'pause_days')::integer, 14), 365)) as pause_days
  ), visible as (
    select o.*, case when a.tsq is null then 0 else ts_rank(o.search, a.tsq) end as rank
    from public.dp_provider_offers o cross join args a
    where o.provider = 'ksp' and o.status = 'published' and o.price > 0
      and (a.external_id is null or o.external_id = a.external_id)
      and (a.tsq is null or o.search @@ a.tsq)
      and (a.tc is null or o.tc_category = a.tc)
      and (a.cat is null or o.category = a.cat)
      and (a.f_brand is null or lower(o.brand) = a.f_brand)
      and (a.min_price is null or o.price >= a.min_price)
      and (a.max_price is null or o.price <= a.max_price)
      and (not a.sale or o.discount_pct >= 1)
  ), ordered as (
    select v.*, row_number() over (order by
      case when a.sort = 'price_asc' then v.price end asc nulls last,
      case when a.sort = 'price_desc' then v.price end desc nulls last,
      case when a.sort = 'discount' then v.discount_pct end desc nulls last,
      case when a.sort = 'new' then v.published_at end desc nulls last,
      case when a.sort not in ('price_asc', 'price_desc', 'discount', 'new') then v.rank end desc,
      case when a.sort not in ('price_asc', 'price_desc', 'discount', 'new') then (v.brand is not null) end desc,
      v.external_id) as pos
    from visible v cross join args a
  ), page as (
    select o.pos, o.provider, o.external_id, o.sku, o.name, o.brand, o.model, o.category, o.tc_category, o.price,
      case when o.discount_pct >= 1 then o.list_price end as list_price, o.discount_pct, o.currency, o.affiliate_url,
      case when o.image_url ~* '^https://([a-z0-9-]+\.)*ksp\.co\.il/' then o.image_url end as image_url,
      o.observed_at, o.verified_at, o.published_at
    from ordered o cross join args a
    where o.pos > a.start_at and o.pos <= a.start_at + a.page_size
  )
  select jsonb_build_object('total', (select count(*) from visible),
    'items', coalesce((select jsonb_agg(to_jsonb(page) - 'pos' order by pos) from page), '[]'::jsonb));
$$;

create or replace function public.dp_offers_public_facets(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  with args as (
    select public.dp_offer_query(p) as tsq, nullif(p->>'tc', '') as tc, nullif(lower(left(p->>'brand', 60)), '') as f_brand,
      coalesce((p->>'sale')::boolean, false) as sale,
      greatest(1, least(coalesce((p->>'pause_days')::integer, 14), 365)) as pause_days
  ), base as (
    select o.tc_category, o.category, o.brand, o.price, o.discount_pct, o.observed_at, o.verified_at
    from public.dp_provider_offers o cross join args a
    where o.provider = 'ksp' and o.status = 'published' and o.price > 0
      and (a.tsq is null or o.search @@ a.tsq) and (not a.sale or o.discount_pct >= 1)
  )
  select jsonb_build_object(
    'tc', coalesce((select jsonb_object_agg(tc_category, n) from (select tc_category, count(*) n from base, args a
        where (a.f_brand is null or lower(base.brand) = a.f_brand) group by 1) x where tc_category is not null), '{}'::jsonb),
    'cat', coalesce((select jsonb_agg(jsonb_build_array(category, n) order by n desc) from (select category, count(*) n from base, args a
        where a.tc is not null and base.tc_category = a.tc and (a.f_brand is null or lower(base.brand) = a.f_brand) group by 1) x), '[]'::jsonb),
    'brand', coalesce((select jsonb_agg(jsonb_build_array(brand, n) order by n desc, brand) from (select brand, count(*) n from base, args a
        where base.brand is not null and (a.tc is null or base.tc_category = a.tc) group by 1 order by 2 desc limit 60) x), '[]'::jsonb),
    'sale', (select count(*) from base, args a where base.discount_pct >= 1 and (a.tc is null or base.tc_category = a.tc)
        and (a.f_brand is null or lower(base.brand) = a.f_brand)),
    'total', (select count(*) from base),
    'price_updated_min', (select min(coalesce(verified_at, observed_at)) from base),
    'price_updated_max', (select max(coalesce(verified_at, observed_at)) from base)
  )
$$;

create or replace function public.dp_offer_catalog_health(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  with args as (
    select greatest(1, least(coalesce((p->>'alert_days')::integer, 7), 365)) as alert_days,
      greatest(1, least(coalesce((p->>'pause_days')::integer, 14), 365)) as pause_days
  ), o as (select x.*, coalesce(x.verified_at, x.observed_at) as price_at from public.dp_provider_offers x where x.provider = 'ksp')
  select jsonb_build_object(
    'total', (select count(*) from o),
    'published', (select count(*) from o where status = 'published'),
    'draft', (select count(*) from o where status = 'draft'),
    'disabled', (select count(*) from o where status = 'disabled'),
    'eligible', (select count(*) from o where status = 'draft' and hold_reason is null),
    'no_price', (select count(*) from o where price is null),
    'no_image', (select count(*) from o where image_url is null),
    'stale', (select count(*) from o, args a where status = 'published' and (price_at is null or price_at < now() - make_interval(days => a.alert_days))),
    'paused', 0,
    'oldest_published_price', (select min(price_at) from o where status = 'published'),
    'newest_price', (select max(price_at) from o),
    'held', coalesce((select jsonb_object_agg(hold_reason, n) from (select hold_reason, count(*) n from o
        where status = 'draft' and hold_reason is not null group by 1) h), '{}'::jsonb),
    'by_category', coalesce((select jsonb_agg(to_jsonb(c) order by c.total desc) from (
        select coalesce(tc_category, '—') as tc, count(*) as total, count(*) filter (where status = 'published') as published,
          count(*) filter (where status = 'draft') as draft, count(*) filter (where status = 'disabled') as disabled,
          round(avg(commission_percent), 2) as avg_commission_percent
        from o group by 1) c), '[]'::jsonb),
    'brands', (select count(distinct lower(brand)) from o where status = 'published' and brand is not null)
  )
$$;