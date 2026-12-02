-- Bounded database-backed pagination and explicit observed-price publication.
-- Existing verified-price readers are unchanged. No existing offers are published here.
begin;
alter table public.dp_provider_offers add column if not exists observed_price_allowed boolean not null default false;
create index if not exists dp_provider_offers_page_idx on public.dp_provider_offers (provider, status, external_id);
create index if not exists dp_provider_offers_category_page_idx on public.dp_provider_offers (provider, status, category, external_id);

create or replace function public.dp_offers_public_page(p jsonb) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with args as (
    select greatest(1,least(coalesce((p->>'limit')::integer,48),100)) as page_size,
      greatest(0,least(coalesce((p->>'offset')::integer,0),1000000)) as start_at,
      left(trim(coalesce(p->>'q','')),100) as q,
      nullif(left(trim(coalesce(p->>'category','')),80),'') as category,
      nullif(p->>'external_id','') as external_id,
      greatest(1,least(coalesce((p->>'max_age_hours')::integer,72),336)) as max_age
  ), eligible as (
    select o.*, (o.price is not null and o.observed_at is not null and o.observed_at >= now() - interval '30 hours' and o.observed_at <= now() + interval '1 hour') as observed_fresh, (o.price is not null and o.verified_at is not null and
      o.verified_at >= now() - make_interval(hours=>a.max_age) and
      o.verified_at <= now() + interval '1 hour') as fresh
    from public.dp_provider_offers o cross join args a
    where o.provider='ksp' and o.status='published'
      and (a.external_id is null or o.external_id=a.external_id)
      and (a.category is null or o.category=a.category)
      and (a.q='' or strpos(lower(concat_ws(' ',o.name,o.brand,o.model,o.sku,o.external_id)),lower(a.q))>0)
  ), visible as (
    select * from eligible where fresh or (observed_price_allowed and observed_fresh)
  ), page as (
    select provider,external_id,sku,name,brand,model,category,
      price,
      case when fresh then list_price end as list_price,
      currency,affiliate_url,
      case when image_url ~* '^https://([a-z0-9-]+\.)*ksp\.co\.il/' then image_url end as image_url,
      description,observed_at,
      case when fresh then verified_at end as verified_at,published_at,observed_price_allowed
    from visible order by external_id
    limit (select page_size from args) offset (select start_at from args)
  )
  select jsonb_build_object('total',(select count(*) from visible),
    'items',coalesce((select jsonb_agg(to_jsonb(page) order by external_id) from page),'[]'::jsonb));
$$;

create or replace function public.dp_offers_admin_page(p jsonb) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with args as (
    select greatest(1,least(coalesce((p->>'limit')::integer,100),100)) as page_size,
      greatest(0,least(coalesce((p->>'offset')::integer,0),1000000)) as start_at,
      left(trim(coalesce(p->>'q','')),100) as q,
      nullif(p->>'status','') as status
  ), filtered as (
    select o.* from public.dp_provider_offers o cross join args a
    where o.provider='ksp' and (a.status is null or o.status=a.status)
      and (a.q='' or strpos(lower(concat_ws(' ',o.name,o.brand,o.model,o.sku,o.external_id,o.category)),lower(a.q))>0)
  ), page as (
    select * from filtered order by external_id
    limit (select page_size from args) offset (select start_at from args)
  )
  select jsonb_build_object('total',(select count(*) from filtered),
    'items',coalesce((select jsonb_agg(to_jsonb(page) order by external_id) from page),'[]'::jsonb));
$$;

-- Explicit admin action, not an automatic conversion of drafts. The public reader allows recent observed prices only after explicit approval; discounts still require verification. Disabled offers are never silently re-enabled.
create or replace function public.dp_offer_publish_observed_price_allowed(p jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare n integer; ids text[];
begin
  if p->>'provider' is distinct from 'ksp' then raise exception 'INVALID_PROVIDER'; end if;
  select coalesce(array_agg(x), '{}') into ids from jsonb_array_elements_text(p->'ids') x;
  if cardinality(ids)<1 or cardinality(ids)>500 then raise exception 'INVALID_ITEMS'; end if;
  update public.dp_provider_offers set status='published',observed_price_allowed=true,
    published_at=coalesce(published_at,now()),updated_at=now()
    where provider='ksp' and external_id=any(ids) and status in ('draft','published')
      and affiliate_url='https://ksp.co.il/appkey/22461/item/'||external_id
      and price is not null and observed_at >= now() - interval '30 hours' and observed_at <= now() + interval '1 hour'
      and nullif(trim(category),'') is not null
      and image_url ~* '^https://([a-z0-9-]+\.)*ksp\.co\.il/';
  get diagnostics n=row_count;
  insert into public.dp_offer_log(provider,action,count,detail)
    values ('ksp','status',n,jsonb_build_object('status','published','observed_price_allowed',true,'requested',cardinality(ids)));
  return jsonb_build_object('changed',n,'requested',cardinality(ids));
end $$;

-- An ordinary status change revokes the separate observed-price permission.
create or replace function public.dp_offer_set_status(p jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare n integer; s text := p->>'status'; prov text := p->>'provider'; ids text[];
begin
  if s not in ('draft','published','disabled') then raise exception 'INVALID_STATUS'; end if;
  select coalesce(array_agg(x),'{}') into ids from jsonb_array_elements_text(p->'ids') x;
  if cardinality(ids)>500 then raise exception 'INVALID_ITEMS'; end if;
  update public.dp_provider_offers set status=s,observed_price_allowed=false,updated_at=now(),
    published_at=case when s='published' then coalesce(published_at,now()) else published_at end
  where provider=prov and external_id=any(ids)
    and (s<>'published' or (price is not null and verified_at is not null
      and verified_at>=now()-make_interval(hours=>coalesce((p->>'max_age_hours')::integer,72))
      and verified_at<=now()+interval '1 hour'));
  get diagnostics n=row_count;
  insert into public.dp_offer_log(provider,action,count,detail)
    values (prov,'status',n,jsonb_build_object('status',s,'requested',cardinality(ids)));
  return jsonb_build_object('changed',n,'requested',cardinality(ids));
end $$;

revoke all on function public.dp_offers_public_page(jsonb), public.dp_offers_admin_page(jsonb),
  public.dp_offer_publish_observed_price_allowed(jsonb), public.dp_offer_set_status(jsonb) from public,anon,authenticated;
grant execute on function public.dp_offers_public_page(jsonb), public.dp_offers_admin_page(jsonb),
  public.dp_offer_publish_observed_price_allowed(jsonb), public.dp_offer_set_status(jsonb) to service_role;
commit;
