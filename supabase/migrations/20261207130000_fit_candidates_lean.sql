-- TACHLES FIT: dp_fit_candidates returned every product column (images, video, URLs ...), about 1.1 MB,
-- and took ~2.6 s in production. It now returns only the fields FIT uses. Same filters, same rows.
create or replace function public.dp_fit_candidates(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'products', coalesce((select jsonb_agg(jsonb_build_object(
        'product_id', d.product_id, 'title', d.title, 'image', d.image, 'affiliate_url', d.affiliate_url,
        'orders', d.orders, 'price', d.price, 'currency', d.currency, 'price_observed_at', d.price_observed_at,
        'sku_id', d.sku_id, 'status', d.status, 'reject_reasons', d.reject_reasons, 'shop_name', d.shop_name)
        order by d.orders desc nulls last, d.product_id)
      from dp_products d
      where d.source = 'aliexpress' and not d.manual_unpublished
        and (d.status = 'published' or (d.status = 'rejected' and coalesce(d.reject_reasons, '{}') <@ array['brand', 'sales']::text[]))
        and coalesce(d.orders, 0) >= greatest(0, coalesce((p->>'min_orders')::integer, 100))
        and d.affiliate_url is not null and d.price is not null and d.currency = 'ILS' and d.price_missing_count < 3
        and d.title ~* '(roborock|dreame|xiaomi|mijia|רובורוק|דרים|שיאומי)'
        and d.title ~* '(filter|פילטר|מסנ|hepa|brush|מברש|mop|מטלי|מגב|סמרטוט|bag|שקי|תיק|kit|ערכ|חלק|חלפים|חילוף|מכסה|מיכל|גלגל|tricut|טריקוט)'), '[]'::jsonb),
    'offers', coalesce((select jsonb_agg(jsonb_build_object(
        'external_id', o.external_id, 'name', o.name, 'brand', o.brand, 'price', o.price, 'currency', o.currency,
        'affiliate_url', o.affiliate_url, 'observed_at', o.observed_at,
        'image_url', case when o.image_url ~* '^https://([a-z0-9-]+\.)*ksp\.co\.il/' then o.image_url end)
        order by o.external_id)
      from dp_provider_offers o
      where o.provider = 'ksp' and o.status = 'published' and o.price > 0
        and o.observed_at > now() - make_interval(days => greatest(1, least(coalesce((p->>'pause_days')::integer, 14), 60)))
        and o.name ~* '(roborock|dreame|xiaomi|mijia|רובורוק|דרים|שיאומי)'
        and o.name ~* '(filter|פילטר|מסנ|hepa|brush|מברש|mop|מטלי|מגב|bag|שקי|kit|ערכ|חלק|חילוף)'), '[]'::jsonb))
$$;
revoke all on function public.dp_fit_candidates(jsonb) from public, anon, authenticated;
grant execute on function public.dp_fit_candidates(jsonb) to service_role;
