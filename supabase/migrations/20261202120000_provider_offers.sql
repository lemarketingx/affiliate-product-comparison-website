-- Multi-provider offers (KSP first). Additive only: no existing table, row or function changes
-- behaviour for AliExpress. Offers live in their own table because every AliExpress job
-- (discover, prices, links) scans dp_products; a KSP row there would be sent to AliExpress.
-- Identity is (provider, external_id), e.g. ksp:511966. Writes only through dp_* functions,
-- service role only, RLS on.
begin;

create table if not exists public.dp_provider_offers (
  provider text not null check (provider in ('ksp')),
  external_id text not null check (external_id ~ '^[0-9]{4,12}$'),
  sku text check (sku is null or sku ~ '^[A-Za-z0-9._/-]{1,40}$'),
  name text not null check (length(name) between 2 and 200),
  brand text check (brand is null or length(brand) <= 60),
  model text check (model is null or length(model) <= 80),
  category text check (category is null or length(category) <= 80),
  -- Current price and, only with evidence from the same observation, the previous price.
  price numeric(12,2) check (price is null or price > 0),
  list_price numeric(12,2) check (list_price is null or list_price > 0),
  currency text not null default 'ILS' check (currency = 'ILS'),
  -- Admin only: never returned by the public reader.
  commission_percent numeric(6,3) check (commission_percent is null or commission_percent between 0 and 100),
  commission_amount numeric(12,2) check (commission_amount is null or commission_amount >= 0),
  affiliate_url text not null check (affiliate_url ~ '^https://(www\.)?ksp\.co\.il/'),
  image_url text check (image_url is null or image_url ~ '^https://'),
  description text check (description is null or length(description) <= 2000),
  data_source text not null check (data_source in ('manual', 'csv', 'paste', 'json', 'api')),
  -- When the price was seen at the provider, and when a person (or the API) confirmed it.
  observed_at timestamptz,
  verified_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'published', 'disabled')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (provider, external_id),
  check (list_price is null or price is null or list_price >= price)
);
create index if not exists dp_provider_offers_status_idx on public.dp_provider_offers (provider, status);

create table if not exists public.dp_offer_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  provider text not null,
  action text not null check (action in ('import', 'status', 'error')),
  count integer not null default 0,
  detail jsonb
);

-- Clicks: which provider the numeric id belongs to (an AliExpress id and a KSP UIN can collide).
alter table public.dp_click_events add column if not exists provider text not null default 'aliexpress';
do $$ begin
  alter table public.dp_click_events add constraint dp_click_events_provider_chk check (provider in ('aliexpress', 'ksp'));
exception when duplicate_object then null; end $$;

alter table public.dp_provider_offers enable row level security;
alter table public.dp_offer_log enable row level security;

-- Upsert a batch. New rows are drafts. A missing (null) field never overwrites a stored value.
-- Price, previous price and observation time are replaced together so they stay one observation.
create or replace function public.dp_offer_upsert(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare it jsonb; ins integer := 0; upd integer := 0; was boolean; prov text := p->>'provider';
begin
  if prov is distinct from 'ksp' then raise exception 'INVALID_PROVIDER'; end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') > 500 then raise exception 'INVALID_ITEMS'; end if;
  for it in select * from jsonb_array_elements(p->'items') loop
    select true into was from dp_provider_offers where provider = prov and external_id = it->>'external_id';
    insert into dp_provider_offers as o (provider, external_id, sku, name, brand, model, category, price, list_price,
      commission_percent, commission_amount, affiliate_url, image_url, description, data_source, observed_at, verified_at)
    values (prov, it->>'external_id', it->>'sku', it->>'name', it->>'brand', it->>'model', it->>'category',
      (it->>'price')::numeric, (it->>'list_price')::numeric, (it->>'commission_percent')::numeric,
      (it->>'commission_amount')::numeric, it->>'affiliate_url', it->>'image_url', it->>'description',
      p->>'data_source', (it->>'observed_at')::timestamptz, (it->>'verified_at')::timestamptz)
    on conflict (provider, external_id) do update set
      sku = coalesce(excluded.sku, o.sku),
      name = coalesce(excluded.name, o.name),
      brand = coalesce(excluded.brand, o.brand),
      model = coalesce(excluded.model, o.model),
      category = coalesce(excluded.category, o.category),
      price = case when excluded.price is null then o.price else excluded.price end,
      list_price = case when excluded.price is null then o.list_price else excluded.list_price end,
      observed_at = case when excluded.price is null then o.observed_at else excluded.observed_at end,
      verified_at = case when excluded.price is null then o.verified_at else excluded.verified_at end,
      commission_percent = coalesce(excluded.commission_percent, o.commission_percent),
      commission_amount = coalesce(excluded.commission_amount, o.commission_amount),
      affiliate_url = coalesce(excluded.affiliate_url, o.affiliate_url),
      image_url = coalesce(excluded.image_url, o.image_url),
      description = coalesce(excluded.description, o.description),
      data_source = excluded.data_source,
      updated_at = now();
    if was then upd := upd + 1; else ins := ins + 1; end if;
    was := null;
  end loop;
  insert into dp_offer_log (provider, action, count, detail)
    values (prov, 'import', ins + upd, jsonb_build_object('inserted', ins, 'updated', upd, 'data_source', p->>'data_source'));
  return jsonb_build_object('inserted', ins, 'updated', upd);
end $$;

-- Publish / disable / back to draft. Publishing requires a verified current price and a link.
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
    and (s <> 'published' or (price is not null and verified_at is not null and affiliate_url is not null));
  get diagnostics n = row_count;
  insert into dp_offer_log (provider, action, count, detail)
    values (prov, 'status', n, jsonb_build_object('status', s, 'requested', cardinality(ids)));
  return jsonb_build_object('changed', n, 'requested', cardinality(ids));
end $$;

-- Admin list (includes commission). Public list (published only, no commission fields).
create or replace function public.dp_offers_admin(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(o) order by o.updated_at desc), '[]'::jsonb)
  from (select * from dp_provider_offers where provider = coalesce(p->>'provider', provider)
        order by updated_at desc limit least(coalesce((p->>'limit')::integer, 500), 2000)) o
$$;

create or replace function public.dp_offers_public(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(o) order by o.published_at desc nulls last, o.external_id), '[]'::jsonb)
  from (select provider, external_id, sku, name, brand, model, category, price, list_price, currency,
               affiliate_url, image_url, description, observed_at, verified_at, published_at
        from dp_provider_offers where status = 'published'
        order by published_at desc nulls last, external_id
        limit least(coalesce((p->>'limit')::integer, 200), 1000)) o
$$;

create or replace function public.dp_offer_summary(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'providers', coalesce((select jsonb_agg(to_jsonb(x)) from (
        select provider, count(*) filter (where status = 'draft') as draft,
          count(*) filter (where status = 'published') as published,
          count(*) filter (where status = 'disabled') as disabled,
          count(*) filter (where status <> 'disabled' and (price is null or verified_at is null)) as needs_price_check,
          count(*) filter (where status = 'published' and verified_at
            < now() - make_interval(hours => coalesce((p->>'max_age_hours')::integer, 72))) as verification_expired,
          max(updated_at) as last_import
        from dp_provider_offers group by provider) x), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(to_jsonb(l) order by l.id desc)
      from (select id, created_at, provider, action, count, detail from dp_offer_log order by id desc limit 20) l), '[]'::jsonb),
    'clicks_30d', coalesce((select jsonb_object_agg(provider, n) from (select provider, count(*) n from dp_click_events
      where created_at > now() - interval '30 days' and not is_test group by provider) c), '{}'::jsonb)
  )
$$;

create or replace function public.dp_offer_log_error(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
begin
  insert into dp_offer_log (provider, action, count, detail)
    values (coalesce(p->>'provider', 'ksp'), 'error', coalesce((p->>'count')::integer, 0), p->'detail');
  return jsonb_build_object('ok', true);
end $$;

-- A click is recorded only for a published offer.
create or replace function public.dp_record_offer_click(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from dp_provider_offers where provider = p->>'provider'
                 and external_id = p->>'external_id' and status = 'published') then
    raise exception 'OFFER_NOT_FOUND';
  end if;
  insert into dp_click_events (product_id, source, page, provider)
    values (p->>'external_id', p->>'source', left(p->>'page', 120), p->>'provider');
  return jsonb_build_object('ok', true);
end $$;

do $$
declare f text;
begin
  foreach f in array array['dp_offer_upsert(jsonb)', 'dp_offer_set_status(jsonb)', 'dp_offers_admin(jsonb)',
    'dp_offers_public(jsonb)', 'dp_offer_summary(jsonb)', 'dp_offer_log_error(jsonb)', 'dp_record_offer_click(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
grant select, insert, update, delete on public.dp_provider_offers, public.dp_offer_log to service_role;
grant usage, select on all sequences in schema public to service_role;

commit;
