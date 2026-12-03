-- Owner decision 2026-12-03: KSP offers are published and shown with their stored price and its
-- update time; the price is no longer withheld when its manual check is older than max_age_hours.
-- AliExpress price rules (dp_products) are unchanged. Commission stays admin-only.

-- Publishing needs a stored price (the link is enforced by the table's check constraint).
create or replace function public.dp_offer_set_status(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare n integer; s text := p->>'status'; prov text := p->>'provider'; ids text[];
begin
  if s not in ('draft', 'published', 'disabled') then raise exception 'INVALID_STATUS'; end if;
  select coalesce(array_agg(x), '{}') into ids from jsonb_array_elements_text(p->'ids') x;
  if cardinality(ids) > 500 then raise exception 'INVALID_ITEMS'; end if;
  update dp_provider_offers set status = s, updated_at = now(),
    published_at = case when s = 'published' then coalesce(published_at, now()) else published_at end
  where provider = prov and external_id = any(ids)
    and (s <> 'published' or (price is not null and price > 0));
  get diagnostics n = row_count;
  insert into dp_offer_log (provider, action, count, detail)
    values (prov, 'status', n, jsonb_build_object('status', s, 'requested', cardinality(ids)));
  return jsonb_build_object('changed', n, 'requested', cardinality(ids));
end $$;

-- Public list: every published offer with a price, without commission fields.
create or replace function public.dp_offers_public(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(o) order by o.published_at desc nulls last, o.external_id), '[]'::jsonb)
  from (select provider, external_id, sku, name, brand, model, category, price, list_price, currency,
               affiliate_url, image_url, description, observed_at, verified_at, published_at
        from dp_provider_offers where status = 'published' and price is not null and price > 0
        order by published_at desc nulls last, external_id
        limit least(coalesce((p->>'limit')::integer, 200), 1000)) o
$$;

revoke all on function public.dp_offer_set_status(jsonb), public.dp_offers_public(jsonb) from public, anon, authenticated;
grant execute on function public.dp_offer_set_status(jsonb), public.dp_offers_public(jsonb) to service_role;
