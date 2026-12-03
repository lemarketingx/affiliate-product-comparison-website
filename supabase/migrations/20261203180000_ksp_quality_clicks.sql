-- KSP catalog quality, pharmacy review and outbound click reporting (2026-12-03).
-- 1. Backup, then removal, of the superseded observed-price column (owner request: back up before removing).
-- 2. Brand list extended with personal-care brands (same list as lib/providers/brands.ts).
-- 3. Pharmacy: consumer products of a known care brand are no longer held; medicines, medical devices,
--    incontinence, intimate and treatment products stay held.
-- 4. Truncated names (a unit cut off after a number, "100 מ") are held as bad_name.
-- 5. Clicks keep the category; dp_click_report gives provider / page / category / product / day totals.
-- Nothing here deletes an offer. A price that is not refreshed only hides the offer (dp_offer_query).
begin;

-- 1 ---------------------------------------------------------------------------------------------
create table if not exists public.dp_backup_offer_observed_price (
  provider text not null,
  external_id text not null,
  observed_price_allowed boolean,
  backed_up_at timestamptz not null default now(),
  primary key (provider, external_id)
);
alter table public.dp_backup_offer_observed_price enable row level security;
revoke all on public.dp_backup_offer_observed_price from public, anon, authenticated;
grant select on public.dp_backup_offer_observed_price to service_role;

do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public'
      and table_name = 'dp_provider_offers' and column_name = 'observed_price_allowed') then
    execute 'insert into public.dp_backup_offer_observed_price (provider, external_id, observed_price_allowed)
             select provider, external_id, observed_price_allowed from public.dp_provider_offers
             on conflict (provider, external_id) do nothing';
  end if;
end $$;
drop function if exists public.dp_offer_publish_observed_price_allowed(jsonb);
alter table public.dp_provider_offers drop column if exists observed_price_allowed;

-- 2 ---------------------------------------------------------------------------------------------
create or replace function public.dp_detect_brand(name text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select b.brand from unnest(array[
    'Samsung','Apple','Xiaomi','Redmi','POCO','Sony','JBL','Bosch','Makita','DeWalt','Dreame','Roborock','Anker','Soundcore',
    'Eufy','Belkin','Philips','Tefal','LG','Lenovo','ASUS','Acer','Dell','MSI','TP-Link','Tapo','Sennheiser','Bose','Huawei',
    'OnePlus','Google','Garmin','Amazfit','Logitech','Razer','Corsair','SteelSeries','HyperX','Kingston','SanDisk','Lexar',
    'Seagate','Canon','Nikon','Fujifilm','GoPro','DJI','Insta360','Marshall','Harman Kardon','Beats','Jabra','Shokz','Nintendo',
    'Microsoft','Braun','Oral-B','Remington','Panasonic','Rowenta','Kenwood','Delonghi','Nespresso','Ninja','Breville',
    'Russell Hobbs','Dyson','Ecovacs','iRobot','Karcher','Ryobi','Milwaukee','Stanley','Einhell','Metabo','Worx','Weber',
    'Napoleon','Broil King','Coleman','EcoFlow','Baseus','Ugreen','LEGO','Playmobil','Hasbro','Mattel','Chicco','Samsonite',
    'Casio','Suunto','Netgear','D-Link','Ezviz','Imou','Reolink','70mai','Nanoleaf','Yeelight','Sonos','Denon','Yamaha','Onkyo',
    'Pioneer','Audio-Technica','AKG','Shure','Rode','Godox','Elgato','Wacom','Epson','Brother','Intel','AMD','Gigabyte',
    'Cooler Master','Thermaltake','NZXT','Narwal','Deerma','Kapro','Wusthof','Bialetti','Tramontina','Keter','Brita','Energizer',
    'Duracell','Xtreme','Oppo','Realme','Motorola','Nokia','Honor','Polar','Fitbit','Withings','Medisana','Beurer','Omron',
    'Gillette','Wahl','BaByliss','Nivea','Schwarzkopf','Garnier','Neutrogena','Palmers','Colgate','Rexona','Wella','Gliss',
    'Sensodyne','Elmex','Pantene','Head & Shoulders','Syoss','TRESemme','Old Spice','Vaseline','Huggies','Pampers','Palmolive',
    'Maybelline','Revlon','La Roche-Posay','Vichy','Eucerin','CeraVe','Indola','COSRX','Careline','Nishman','Dr. Fischer','Moraz',
    'Agiva','Persil','Lenor','Bioderma','Lancome','Dove'
  ]) with ordinality b(brand, ord)
  where name ~* ('(^|[^A-Za-z0-9])' || replace(replace(b.brand, '+', '\+'), '.', '\.') || '($|[^A-Za-z0-9])')
    and not name ~* ('(תואם|תואמת|תואמים|עבור|(?:^|\s)ל[-־]|לסוללת|לסוללות|למצלמת|למצלמות|למכשיר|למכשירי|לטלפון|לשעון|לשעוני|לרובוט|לשואב|לקונסולת|\mfor|compatible)[^A-Za-z]{0,12}([A-Za-z0-9]+[^A-Za-z0-9]{1,3}){0,1}'
                     || replace(replace(b.brand, '+', '\+'), '.', '\.') || '($|[^A-Za-z0-9])')
  order by strpos(lower(name), lower(b.brand)), b.ord
  limit 1
$$;

-- Fill brands that were not detected before (an explicit or earlier brand is kept).
update public.dp_provider_offers set brand = public.dp_detect_brand(name)
  where provider = 'ksp' and brand is null and public.dp_detect_brand(name) is not null;

-- 3 ---------------------------------------------------------------------------------------------
-- A known consumer care / grooming / household brand in the name.
create or replace function public.dp_offer_care_brand(name text) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select coalesce(name, '') ~* ('(^|[^A-Za-z0-9])(Nivea|Schwarzkopf|Garnier|Neutrogena|Palmers|Colgate|Rexona|Wella|Gliss|Sensodyne|Elmex|'
    || 'Pantene|Head & Shoulders|Syoss|TRESemme|Old Spice|Vaseline|Huggies|Pampers|Palmolive|Maybelline|Revlon|La Roche-Posay|Vichy|'
    || 'Eucerin|CeraVe|Indola|COSRX|Careline|Nishman|Dr\. ?Fischer|Moraz|Agiva|Persil|Lenor|Bioderma|Lancome|Dove|Always|Ariel|Fairy|'
    || 'Finish|Axe|Victorias Secret|Calvin Klein|Gillette|Philips|Braun|Oral-B|Remington|BaByliss|Wahl|Panasonic|Rowenta|Dreame)($|[^A-Za-z0-9])')
$$;

-- Medicines, supplements, medical devices, treatment claims, incontinence, intimate and sexual products.
-- Deliberately broad: a false hold only keeps a product as a draft.
create or replace function public.dp_offer_medical(name text) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select coalesce(name, '') ~* ('(תרופ|תוסף|כמוסות|טבליות|משכך|כאב|אנטיביוט|משחה|טיפולי|טיפות|לאף|שיעול|גרון|סירופ|חבישה|פלסטר|'
    || 'מדחום|לחץ דם|סוכר|אינהלצ|נבולייזר|רפואי|מרשם|הריון|ביוץ|קונדום|סיכה|אינטימ|עדשות|נשיר|מינוקסיד|קנאביס|CBD|שתן|בריחת|'
    || 'מבוגרים|פטרי|יבלות|(^|[^א-ת])כינים|מזרק|סטריל|פצע|כוויות|טחור|עצירות|שלשול|קיבה|אלרג|הרזיה|דיאט|חיטוי|זיהום|דלקת|'
    || 'פסוריאזיס|אקזמה|Seni|ויברטור|עזרה ראשונה)')
$$;

create or replace function public.dp_offer_restricted(src_category text, name text) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select (btrim(coalesce(src_category, '')) = 'פארם'
          and (not public.dp_offer_care_brand(name) or public.dp_offer_medical(name)))
    or coalesce(name, '') ~* '(סיגרי|וייפ|ויפ |vape|נרגיל|טבק|ויברטור|דילדו|קונדום|אביזר מין|וודקה|וויסקי|ויסקי|ליקר |משקה אלכוהולי|אגרופן|גז מדמיע|תחמושת|תרופ|תוסף תזונה)'
$$;

-- 4 ---------------------------------------------------------------------------------------------
create or replace function public.dp_offer_truncated_name(name text) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select coalesce(name, '') ~ '[0-9]\s?[-–]?\s?[מסקג]$'
$$;

create or replace function public.dp_offer_hold_reason(o public.dp_provider_offers) returns text
language sql stable set search_path = '' as $$
  select case
    when o.price is null or o.price <= 0 then 'no_price'
    when o.image_url is null or o.image_url !~* '^https://([a-z0-9-]+\.)*ksp\.co\.il/' then 'no_image'
    when length(btrim(o.name)) < 4 or o.name !~ '[A-Za-zא-ת]' or public.dp_offer_truncated_name(o.name) then 'bad_name'
    when o.tc_category is null then 'no_category'
    when public.dp_offer_restricted(o.category, o.name) then 'restricted'
    else null end
$$;

-- 5 ---------------------------------------------------------------------------------------------
alter table public.dp_click_events add column if not exists category text check (category is null or length(category) <= 40);
create index if not exists dp_click_events_provider_created_idx on public.dp_click_events (provider, created_at desc);

create or replace function public.dp_record_offer_click(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare cat text;
begin
  select tc_category into cat from dp_provider_offers where provider = p->>'provider'
    and external_id = p->>'external_id' and status = 'published';
  if not found then raise exception 'OFFER_NOT_FOUND'; end if;
  insert into dp_click_events (product_id, source, page, provider, category)
    values (p->>'external_id', p->>'source', left(p->>'page', 120), p->>'provider', cat);
  return jsonb_build_object('ok', true);
end $$;

-- Outbound clicks for the admin. Clicks are not sales; test clicks are excluded. AliExpress clicks take
-- the product's category slug, KSP clicks the category stored at click time.
create or replace function public.dp_click_report(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  with a as (select greatest(1, least(coalesce((p->>'days')::integer, 30), 365)) as days),
  c as (
    select e.created_at, e.provider, e.product_id, coalesce(e.page, '/go') as page,
      coalesce(e.category, pr.category_slug) as category,
      coalesce(o.name, pr.title) as name
    from dp_click_events e
    left join dp_provider_offers o on e.provider <> 'aliexpress' and o.provider = e.provider and o.external_id = e.product_id
    left join dp_products pr on e.provider = 'aliexpress' and pr.product_id = e.product_id
    where not e.is_test and e.created_at > now() - make_interval(days => (select days from a)))
  select jsonb_build_object(
    'days', (select days from a),
    'total', (select count(*) from c),
    'by_provider', coalesce((select jsonb_object_agg(provider, n) from (select provider, count(*) n from c group by 1) x), '{}'::jsonb),
    'by_page', coalesce((select jsonb_agg(jsonb_build_object('page', page, 'clicks', n) order by n desc) from (
        select page, count(*) n from c group by 1 order by 2 desc limit 30) x), '[]'::jsonb),
    'by_category', coalesce((select jsonb_agg(jsonb_build_object('category', category, 'clicks', n) order by n desc) from (
        select coalesce(category, 'unknown') as category, count(*) n from c group by 1 order by 2 desc limit 30) x), '[]'::jsonb),
    'top_products', coalesce((select jsonb_agg(jsonb_build_object('provider', provider, 'product_id', product_id, 'name', name,
        'category', category, 'clicks', n) order by n desc) from (
        select provider, product_id, max(name) as name, max(category) as category, count(*) n from c
        group by 1, 2 order by 5 desc limit 25) x), '[]'::jsonb),
    'by_day', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'clicks', n) order by d) from (
        select (created_at at time zone 'Asia/Jerusalem')::date as d, count(*) n from c group by 1) x), '[]'::jsonb)
  )
$$;

do $$ declare f text; begin
  foreach f in array array['dp_detect_brand(text)', 'dp_offer_care_brand(text)', 'dp_offer_medical(text)',
    'dp_offer_restricted(text, text)', 'dp_offer_truncated_name(text)', 'dp_offer_hold_reason(public.dp_provider_offers)',
    'dp_record_offer_click(jsonb)', 'dp_click_report(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

commit;
