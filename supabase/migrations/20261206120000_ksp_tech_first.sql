-- Technology first on browse views of the KSP catalog (optional 'prefer' argument; without it nothing changes).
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
      greatest(1, least(coalesce((p->>'pause_days')::integer, 14), 365)) as pause_days,
      case when jsonb_typeof(p->'prefer') = 'array' then array(select left(x, 40) from jsonb_array_elements_text(p->'prefer') x limit 10) end as prefer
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
      -- Owner decision 2026-12-06: when browsing (no search words, no category, no price sort),
      -- the preferred categories (technology) come first; the chosen order applies inside each group.
      case when a.prefer is not null and a.tsq is null and a.tc is null and a.sort in ('relevance', 'discount', 'new')
        then coalesce(v.tc_category = any(a.prefer), false) end desc nulls last,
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
