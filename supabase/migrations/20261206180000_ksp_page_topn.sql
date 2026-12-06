-- Speed: the public KSP page sorted every published offer (45k+, whole rows incl. the search
-- vector) with a window function to return one page. Now only the sort keys are sorted, the
-- page is cut with OFFSET/LIMIT, and full rows are read for those rows only.
-- Same filters, same order (external_id stays the final tie-break), same JSON output.
-- Measured on production data (warm): 450 → 82 ms (48 rows), 470 → 84 ms (home, prefer),
-- 210 → 56 ms (sale/discount), 350 → 80 ms (price_asc, page 21). Output compared equal on 7 shapes.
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
      case when jsonb_typeof(p->'prefer') = 'array' then p->'prefer' end as prefer
  ), keys as (
    select o.external_id,
      -- Owner decision 2026-12-06: when browsing (no search words, no category, no price sort),
      -- the preferred categories (technology) come first; the chosen order applies inside each group.
      case when a.prefer is not null and a.tsq is null and a.tc is null and a.sort in ('relevance', 'discount', 'new')
        then coalesce(a.prefer ? o.tc_category, false) end as k_pref,
      case when a.sort = 'price_asc' then o.price end as k_pa,
      case when a.sort = 'price_desc' then o.price end as k_pd,
      case when a.sort = 'discount' then o.discount_pct end as k_disc,
      case when a.sort = 'new' then o.published_at end as k_new,
      case when a.sort not in ('price_asc', 'price_desc', 'discount', 'new')
        then case when a.tsq is null then 0 else ts_rank(o.search, a.tsq) end end as k_rank,
      case when a.sort not in ('price_asc', 'price_desc', 'discount', 'new') then (o.brand is not null) end as k_brand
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
  ), pick as (
    select k.* from keys k
    order by k.k_pref desc nulls last, k.k_pa asc nulls last, k.k_pd desc nulls last, k.k_disc desc nulls last,
      k.k_new desc nulls last, k.k_rank desc, k.k_brand desc, k.external_id
    offset (select start_at from args) limit (select page_size from args)
  ), page as (
    select pk.k_pref, pk.k_pa, pk.k_pd, pk.k_disc, pk.k_new, pk.k_rank, pk.k_brand, o.provider, o.external_id, o.sku, o.name, o.brand, o.model, o.category, o.tc_category, o.price,
      case when o.discount_pct >= 1 then o.list_price end as list_price, o.discount_pct, o.currency, o.affiliate_url,
      case when o.image_url ~* '^https://([a-z0-9-]+\.)*ksp\.co\.il/' then o.image_url end as image_url,
      o.observed_at, o.verified_at, o.published_at
    from pick pk join public.dp_provider_offers o on o.provider = 'ksp' and o.external_id = pk.external_id
  )
  select jsonb_build_object('total', (select count(*) from keys),
    'items', coalesce((select jsonb_agg(to_jsonb(page) - array['k_pref', 'k_pa', 'k_pd', 'k_disc', 'k_new', 'k_rank', 'k_brand']
      order by k_pref desc nulls last, k_pa asc nulls last, k_pd desc nulls last, k_disc desc nulls last,
        k_new desc nulls last, k_rank desc, k_brand desc, external_id) from page), '[]'::jsonb));
$$;
