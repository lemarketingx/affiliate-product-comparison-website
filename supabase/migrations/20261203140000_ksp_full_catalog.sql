-- Full KSP catalog (owner brief 2026-12-03): every eligible KSP offer can be published and browsed
-- with server-side search, filters, sorting and pagination. Supersedes the observed-price/30 h policy of
-- 20261202151000 (owner decision: the stored KSP price is shown; an offer whose price has not been
-- refreshed for DEALPILOT_OFFER_PAUSE_DAYS is paused automatically). AliExpress tables are untouched.
begin;

-- ---------------------------------------------------------------------------------------------
-- Unified TACHLES taxonomy. The provider's own category is kept in `category`; `tc_category` is
-- derived from it (the same slugs as lib/providers/taxonomy.ts; a unit test keeps them in sync).
create or replace function public.dp_tc_category(src text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select case btrim(coalesce(src, ''))
    when 'מחשבים וסלולר' then 'tech' when 'צילום' then 'tech' when 'גיימינג' then 'tech'
    when 'סאונד' then 'audio'
    when 'טלוויזיות' then 'tv'
    when 'מוצרי חשמל' then 'appliances' when 'מיזוג וחימום' then 'appliances'
    when 'לבית' then 'home' when 'רהיטים' then 'home' when 'תאורה' then 'home' when 'ניקיון' then 'home'
      when 'בית חכם' then 'home' when 'סניטריה' then 'home'
    when 'למטבח' then 'kitchen' when 'קפה ותה' then 'kitchen'
    when 'כלי עבודה' then 'tools' when 'לגינה' then 'tools'
    when 'קמפינג' then 'outdoor' when 'בישול חוץ' then 'outdoor'
    when 'ספורט' then 'sport' when 'גלגלים' then 'sport'
    when 'לרכב' then 'car'
    when 'צעצועים' then 'kids' when 'תינוקות' then 'kids' when 'ציוד לבית הספר' then 'kids'
    when 'Beauty' then 'beauty' when 'בשמים' then 'beauty' when 'פארם' then 'beauty' when 'בריאות' then 'beauty'
    when 'הלבשה' then 'fashion' when 'תיקים ומזוודות' then 'fashion' when 'שעונים' then 'fashion'
    when 'למשרד' then 'office'
    else null end
$$;

-- Restricted for promotion: tobacco/vaping, sexual products, spirits, weapons. The pharmacy category is
-- held as a whole: it mixes cosmetics with medicines whose advertising to the public is restricted,
-- and the two cannot be told apart reliably from the name alone.
create or replace function public.dp_offer_restricted(src_category text, name text) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select btrim(coalesce(src_category, '')) = 'פארם'
    or coalesce(name, '') ~* '(סיגרי|וייפ|ויפ |vape|נרגיל|טבק|ויברטור|דילדו|קונדום|אביזר מין|וודקה|וויסקי|ויסקי|ליקר |משקה אלכוהולי|אגרופן|גז מדמיע|תחמושת|תרופ|תוסף תזונה)'
$$;

-- Brand detection from the product name: a whole-word match against a curated list, never when the
-- brand follows a compatibility phrase ("תואם ל-", "עבור", "for"). The same list lives in
-- lib/providers/brands.ts (KNOWN_BRANDS); a unit test checks that both agree.
create or replace function public.dp_detect_brand(name text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select b.brand from unnest(array[
    'Samsung','Apple','Xiaomi','Redmi','POCO','Sony','JBL','Bosch','Makita','DeWalt','Dreame','Roborock','Anker','Soundcore','Eufy',
    'Belkin','Philips','Tefal','LG','Lenovo','ASUS','Acer','Dell','MSI','TP-Link','Tapo','Sennheiser','Bose','Huawei','OnePlus','Google',
    'Garmin','Amazfit','Logitech','Razer','Corsair','SteelSeries','HyperX','Kingston','SanDisk','Lexar','Seagate','Canon','Nikon',
    'Fujifilm','GoPro','DJI','Insta360','Marshall','Harman Kardon','Beats','Jabra','Shokz','Nintendo','Microsoft','Braun','Oral-B',
    'Remington','Panasonic','Rowenta','Kenwood','Delonghi','Nespresso','Ninja','Breville','Russell Hobbs','Dyson','Ecovacs','iRobot',
    'Karcher','Ryobi','Milwaukee','Stanley','Einhell','Metabo','Worx','Weber','Napoleon','Broil King','Coleman','EcoFlow','Baseus',
    'Ugreen','LEGO','Playmobil','Hasbro','Mattel','Chicco','Samsonite','Casio','Suunto','Netgear','D-Link','Ezviz','Imou','Reolink',
    '70mai','Nanoleaf','Yeelight','Sonos','Denon','Yamaha','Onkyo','Pioneer','Audio-Technica','AKG','Shure','Rode','Godox','Elgato',
    'Wacom','Epson','Brother','Intel','AMD','Gigabyte','Cooler Master','Thermaltake','NZXT','Narwal','Deerma','Kapro','Wusthof',
    'Bialetti','Tramontina','Keter','Brita','Energizer','Duracell','Xtreme','Oppo','Realme','Motorola','Nokia','Honor',
    'Polar','Fitbit','Withings','Medisana','Beurer','Omron','Gillette','Wahl','BaByliss'
  ]) with ordinality b(brand, ord)
  where name ~* ('(^|[^A-Za-z0-9])' || replace(replace(b.brand, '+', '\+'), '.', '\.') || '($|[^A-Za-z0-9])')
    and not name ~* ('(תואם|תואמת|תואמים|עבור|ל-|ל־|לסוללת|לסוללות|למצלמת|למצלמות|למכשיר|למכשירי|לטלפון|לשעון|לשעוני|לרובוט|לשואב|לקונסולת|\mfor|compatible)[^A-Za-z]{0,12}([A-Za-z0-9]+[^A-Za-z0-9]{1,3}){0,1}'
                     || replace(replace(b.brand, '+', '\+'), '.', '\.') || '($|[^A-Za-z0-9])')
  order by strpos(lower(name), lower(b.brand)), b.ord
  limit 1
$$;

alter table public.dp_provider_offers
  add column if not exists tc_category text generated always as (public.dp_tc_category(category)) stored,
  add column if not exists discount_pct integer generated always as (
    case when list_price > price and price > 0 then floor((1 - price / list_price) * 100)::integer end) stored,
  add column if not exists search tsvector generated always as (to_tsvector('simple'::regconfig,
    coalesce(name, '') || ' ' || coalesce(brand, '') || ' ' || coalesce(model, '') || ' ' || coalesce(sku, '') || ' '
    || external_id || ' ' || coalesce(category, ''))) stored,
  -- Why a draft is not publishable (set by dp_offer_publish_eligible); null when it is or was never checked.
  add column if not exists hold_reason text check (hold_reason is null or hold_reason in
    ('no_price', 'no_image', 'bad_name', 'no_category', 'restricted'));

create index if not exists dp_provider_offers_search_idx on public.dp_provider_offers using gin (search);
create index if not exists dp_provider_offers_pub_cat_idx on public.dp_provider_offers (provider, status, tc_category, price);
create index if not exists dp_provider_offers_pub_brand_idx on public.dp_provider_offers (provider, status, lower(brand));
create index if not exists dp_provider_offers_pub_disc_idx on public.dp_provider_offers (provider, status, discount_pct desc nulls last);
create index if not exists dp_provider_offers_pub_new_idx on public.dp_provider_offers (provider, status, published_at desc);

-- The 30 h observed-price permission is superseded by the owner's decision.
drop function if exists public.dp_offer_publish_observed_price_allowed(jsonb);
alter table public.dp_provider_offers drop column if exists observed_price_allowed;

-- New or renamed offers without a brand get the detected one (an explicit brand is kept).
create or replace function public.dp_offer_brand_trigger() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.brand is null or (tg_op = 'UPDATE' and new.name is distinct from old.name and new.brand is not distinct from old.brand
      and old.brand is not distinct from public.dp_detect_brand(old.name)) then
    new.brand := public.dp_detect_brand(new.name);
  end if;
  return new;
end $$;
drop trigger if exists dp_offer_brand on public.dp_provider_offers;
create trigger dp_offer_brand before insert or update of name, brand on public.dp_provider_offers
  for each row execute function public.dp_offer_brand_trigger();

-- Re-detect brands with the stricter rules (the importer's earlier list matched compatibility names).
update public.dp_provider_offers set brand = public.dp_detect_brand(name) where provider = 'ksp';

-- ---------------------------------------------------------------------------------------------
-- Publishing. A KSP offer is eligible when it has a real name, a price, a KSP-hosted image, a category
-- that maps to the taxonomy, and is not restricted. The affiliate link is enforced by the table check.
create or replace function public.dp_offer_hold_reason(o public.dp_provider_offers) returns text
language sql stable set search_path = '' as $$
  select case
    when o.price is null or o.price <= 0 then 'no_price'
    when o.image_url is null or o.image_url !~* '^https://([a-z0-9-]+\.)*ksp\.co\.il/' then 'no_image'
    when length(btrim(o.name)) < 4 or o.name !~ '[A-Za-zא-ת]' then 'bad_name'
    when o.tc_category is null then 'no_category'
    when public.dp_offer_restricted(o.category, o.name) then 'restricted'
    else null end
$$;

-- Publishes up to `limit` eligible drafts (default 5000) and records why the others are held.
-- dry_run returns the counts only. Disabled offers are never re-published here.
create or replace function public.dp_offer_publish_eligible(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare n integer := 0; lim integer := greatest(1, least(coalesce((p->>'limit')::integer, 5000), 20000));
  held jsonb; prov text := coalesce(p->>'provider', 'ksp');
begin
  if prov <> 'ksp' then raise exception 'INVALID_PROVIDER'; end if;
  update public.dp_provider_offers o set hold_reason = public.dp_offer_hold_reason(o)
    where o.provider = prov and o.status = 'draft' and o.hold_reason is distinct from public.dp_offer_hold_reason(o);
  if coalesce((p->>'dry_run')::boolean, false) = false then
    update public.dp_provider_offers o set status = 'published', published_at = coalesce(o.published_at, now()), updated_at = now()
      where (o.provider, o.external_id) in (select x.provider, x.external_id from public.dp_provider_offers x
        where x.provider = prov and x.status = 'draft' and x.hold_reason is null order by x.external_id limit lim);
    get diagnostics n = row_count;
    insert into public.dp_offer_log (provider, action, count, detail)
      values (prov, 'status', n, jsonb_build_object('status', 'published', 'rule', 'eligible', 'limit', lim));
  end if;
  select coalesce(jsonb_object_agg(r, c), '{}'::jsonb) into held from (
    select hold_reason r, count(*) c from public.dp_provider_offers where provider = prov and status = 'draft' and hold_reason is not null group by 1) h;
  return jsonb_build_object('published', n, 'held', held,
    'remaining_eligible', (select count(*) from public.dp_provider_offers where provider = prov and status = 'draft' and hold_reason is null));
end $$;

-- Manual status change by UIN list: publishing still needs a stored price.
create or replace function public.dp_offer_set_status(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare n integer; s text := p->>'status'; prov text := p->>'provider'; ids text[];
begin
  if s not in ('draft', 'published', 'disabled') then raise exception 'INVALID_STATUS'; end if;
  select coalesce(array_agg(x), '{}') into ids from jsonb_array_elements_text(p->'ids') x;
  if cardinality(ids) > 500 then raise exception 'INVALID_ITEMS'; end if;
  update public.dp_provider_offers set status = s, updated_at = now(),
    published_at = case when s = 'published' then coalesce(published_at, now()) else published_at end
  where provider = prov and external_id = any(ids) and (s <> 'published' or (price is not null and price > 0));
  get diagnostics n = row_count;
  insert into public.dp_offer_log (provider, action, count, detail)
    values (prov, 'status', n, jsonb_build_object('status', s, 'requested', cardinality(ids)));
  return jsonb_build_object('changed', n, 'requested', cardinality(ids));
end $$;

-- ---------------------------------------------------------------------------------------------
-- Public reader. Filters: q (every word, prefix match), tc, cat (provider category), brand, min, max,
-- sale, external_id. Sort: relevance | price_asc | price_desc | discount | new. 48 per page by default.
-- Visible = published, priced, and refreshed within pause_days (default 14). No commission fields.
create or replace function public.dp_offer_query(p jsonb) returns tsquery
language sql immutable set search_path = '' as $$
  select case when w = '' then null else to_tsquery('simple'::regconfig,
    (select string_agg('''' || t || ''':*', ' & ') from unnest(regexp_split_to_array(w, '\s+')) t where t <> '')) end
  from (select btrim(regexp_replace(regexp_replace(left(coalesce(p->>'q', ''), 100), '[''"״׳:()&|!<>*\\,;?]', ' ', 'g'), '\s+', ' ', 'g')) w) x
$$;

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
      and coalesce(o.verified_at, o.observed_at) >= now() - make_interval(days => a.pause_days)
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

-- Facets for the filter bar, computed with every filter except the facet's own.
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
      and coalesce(o.verified_at, o.observed_at) >= now() - make_interval(days => a.pause_days)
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

-- ---------------------------------------------------------------------------------------------
-- Admin: paged list with every filter, and catalog health for 50k+ offers. Commission stays here.
create or replace function public.dp_offers_admin_page(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  with args as (
    select greatest(1, least(coalesce((p->>'limit')::integer, 100), 200)) as page_size,
      greatest(0, least(coalesce((p->>'offset')::integer, 0), 200000)) as start_at,
      public.dp_offer_query(p) as tsq, left(btrim(coalesce(p->>'q', '')), 100) as q,
      nullif(p->>'status', '') as status, nullif(p->>'tc', '') as tc, nullif(p->>'issue', '') as issue,
      greatest(1, least(coalesce((p->>'alert_days')::integer, 7), 365)) as alert_days
  ), filtered as (
    select o.* from public.dp_provider_offers o cross join args a
    where o.provider = 'ksp' and (a.status is null or o.status = a.status) and (a.tc is null or o.tc_category = a.tc)
      and (a.tsq is null or o.search @@ a.tsq or o.external_id = a.q or o.sku = a.q)
      and (a.issue is null
        or (a.issue = 'stale' and coalesce(o.verified_at, o.observed_at, 'epoch') < now() - make_interval(days => a.alert_days))
        or (a.issue = 'no_image' and o.image_url is null)
        or (a.issue = 'no_price' and o.price is null)
        or o.hold_reason = a.issue)
  ), page as (
    select external_id, sku, name, brand, model, category, tc_category, price, list_price, discount_pct, commission_percent,
      commission_amount, affiliate_url, image_url, observed_at, verified_at, status, hold_reason, published_at, updated_at, data_source
    from filtered order by external_id limit (select page_size from args) offset (select start_at from args)
  )
  select jsonb_build_object('total', (select count(*) from filtered),
    'items', coalesce((select jsonb_agg(to_jsonb(page) order by external_id) from page), '[]'::jsonb));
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
    'paused', (select count(*) from o, args a where status = 'published' and (price_at is null or price_at < now() - make_interval(days => a.pause_days))),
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

do $$ declare f text; begin
  foreach f in array array['dp_offer_publish_eligible(jsonb)', 'dp_offer_set_status(jsonb)', 'dp_offers_public_page(jsonb)',
    'dp_offers_public_facets(jsonb)', 'dp_offers_admin_page(jsonb)', 'dp_offer_catalog_health(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  foreach f in array array['dp_tc_category(text)', 'dp_offer_restricted(text, text)', 'dp_detect_brand(text)',
    'dp_offer_query(jsonb)', 'dp_offer_hold_reason(public.dp_provider_offers)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
commit;
