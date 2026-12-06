-- TACHLES FIT (2026-12-07): accessory compatibility for exact device models.
-- Additive only: three new tables, new dp_fit_* functions, and the price queue also
-- re-checks products that FIT shows. No existing row is changed or deleted.
-- Owner decisions 2026-12-06: third-party parts (rejected only for the brand rule and/or
-- sales) may appear on FIT only, clearly marked; FIT needs >= 100 reported orders.

-- Admin decisions per product and exact model (approve = verified by a person; reject = never shown).
create table if not exists public.dp_fit_decisions (
  product_id text not null check (product_id ~ '^[0-9]{4,24}$'),
  model text not null check (model ~ '^[a-z0-9-]{2,30}/[a-z0-9-]{1,40}$'),
  decision text not null check (decision in ('approve', 'reject')),
  kinds text[] check (kinds is null or kinds <@ array['filter', 'main_brush', 'side_brush', 'mop', 'dust_bag', 'maintenance_kit', 'spare_part']),
  origin text check (origin is null or origin in ('original', 'compatible')),
  note text check (note is null or length(note) <= 200),
  decided_at timestamptz not null default now(),
  primary key (product_id, model)
);

-- Last computed matches (deterministic matcher in the app), kept for reuse: price queue and reports.
create table if not exists public.dp_fit_matches (
  product_id text not null check (product_id ~ '^[0-9]{4,24}$'),
  model text not null check (model ~ '^[a-z0-9-]{2,30}/[a-z0-9-]{1,40}$'),
  level text not null check (level in ('verified', 'possible')),
  method text not null check (method in ('manual', 'part_number', 'seller_title')),
  kinds text[] not null default '{}',
  matched_at timestamptz not null default now(),
  primary key (product_id, model)
);
create index if not exists dp_fit_matches_product_idx on public.dp_fit_matches (product_id);

-- Anonymous daily counts (no IP, cookie, user agent or visitor id), like dp_page_views.
create table if not exists public.dp_fit_events (
  day date not null,
  event text not null check (event in ('view', 'search', 'no_results', 'missing_model')),
  model text not null default '' check (model = '' or model ~ '^[a-z0-9-]{2,30}/[a-z0-9-]{1,40}$'),
  kind text not null default '' check (kind = '' or kind in ('filter', 'main_brush', 'side_brush', 'mop', 'dust_bag', 'maintenance_kit', 'spare_part')),
  query text not null default '' check (length(query) <= 40),
  n integer not null default 0 check (n >= 0),
  primary key (day, event, model, kind, query)
);

alter table public.dp_fit_decisions enable row level security;
alter table public.dp_fit_matches enable row level security;
alter table public.dp_fit_events enable row level security;
revoke all on table public.dp_fit_decisions, public.dp_fit_matches, public.dp_fit_events from public, anon, authenticated;
grant select, insert, update, delete on table public.dp_fit_decisions, public.dp_fit_matches to service_role;
grant select, insert, update on table public.dp_fit_events to service_role;

-- Listings FIT may consider. AliExpress: published, or rejected ONLY for brand and/or sales, with
-- >= min_orders, an affiliate link, an ILS price and not missing from the detail endpoint 3 times.
-- KSP: published offers refreshed within pause_days. The app's matcher decides what fits what.
create or replace function public.dp_fit_candidates(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  with args as (
    select greatest(0, coalesce((p->>'min_orders')::integer, 100)) as min_orders,
      greatest(1, least(coalesce((p->>'pause_days')::integer, 14), 60)) as pause_days
  )
  select jsonb_build_object(
    'products', coalesce((select jsonb_agg(to_jsonb(t) order by t.orders desc nulls last, t.product_id) from (
      select product_id, title, title_language, brand, supplier_brand, shop_name, category_slug, category_label,
        image, jsonb_path_query_array(images, '$[0 to 3]') as images, video_url, product_url, affiliate_url, orders,
        positive_feedback, commission_rate, price, currency, price_field, price_method, sku_id, price_observed_at,
        first_published_at, last_seen_at, status, reject_reasons
      from dp_products, args a
      where source = 'aliexpress' and not manual_unpublished
        and (status = 'published' or (status = 'rejected' and coalesce(reject_reasons, '{}') <@ array['brand', 'sales']::text[]))
        and coalesce(orders, 0) >= a.min_orders
        and affiliate_url is not null and price is not null and currency = 'ILS' and price_missing_count < 3
        and title ~* '(roborock|dreame|xiaomi|mijia|רובורוק|דרים|שיאומי)'
        and title ~* '(filter|פילטר|מסנ|hepa|brush|מברש|mop|מטלי|מגב|סמרטוט|bag|שקי|תיק|kit|ערכ|חלק|חלפים|חילוף|מכסה|מיכל|גלגל|tricut|טריקוט)'
      limit 3000) t), '[]'::jsonb),
    'offers', coalesce((select jsonb_agg(to_jsonb(o) order by o.external_id) from (
      select external_id, name, brand, price, currency, affiliate_url,
        case when image_url ~* '^https://([a-z0-9-]+\.)*ksp\.co\.il/' then image_url end as image_url, observed_at
      from dp_provider_offers, args a
      where provider = 'ksp' and status = 'published' and price > 0
        and observed_at > now() - make_interval(days => a.pause_days)
        and name ~* '(roborock|dreame|xiaomi|mijia|רובורוק|דרים|שיאומי)'
        and name ~* '(filter|פילטר|מסנ|hepa|brush|מברש|mop|מטלי|מגב|bag|שקי|kit|ערכ|חלק|חילוף)'
      limit 500) o), '[]'::jsonb))
$$;

create or replace function public.dp_fit_decisions_list(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(d) order by d.decided_at desc), '[]'::jsonb)
  from (select product_id, model, decision, kinds, origin, note, decided_at from dp_fit_decisions) d
$$;

-- decision: approve | reject | clear (removes the decision; the automatic match applies again).
create or replace function public.dp_fit_decide(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
begin
  if p->>'decision' = 'clear' then
    delete from dp_fit_decisions where product_id = p->>'product_id' and model = p->>'model';
    return jsonb_build_object('ok', true);
  end if;
  insert into dp_fit_decisions (product_id, model, decision, kinds, origin, note, decided_at)
  values (p->>'product_id', p->>'model', p->>'decision',
    case when jsonb_typeof(p->'kinds') = 'array' and jsonb_array_length(p->'kinds') > 0
      then array(select jsonb_array_elements_text(p->'kinds')) end,
    nullif(p->>'origin', ''), nullif(left(p->>'note', 200), ''), now())
  on conflict (product_id, model) do update set decision = excluded.decision, kinds = excluded.kinds,
    origin = excluded.origin, note = excluded.note, decided_at = excluded.decided_at;
  return jsonb_build_object('ok', true);
end $$;

-- Replaces the stored matches with the app's latest computation (one transaction).
create or replace function public.dp_fit_sync(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare n integer;
begin
  if jsonb_typeof(p->'matches') <> 'array' then raise exception 'matches must be an array' using errcode = '22023'; end if;
  delete from dp_fit_matches where true;
  insert into dp_fit_matches (product_id, model, level, method, kinds, matched_at)
  select m->>'product_id', m->>'model', m->>'level', m->>'method',
    coalesce(array(select jsonb_array_elements_text(m->'kinds')), '{}'), now()
  from jsonb_array_elements(p->'matches') m
  on conflict (product_id, model) do nothing;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'matches', n);
end $$;

create or replace function public.dp_fit_track(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
begin
  insert into dp_fit_events (day, event, model, kind, query, n)
  values ((now() at time zone 'Asia/Jerusalem')::date, p->>'event', coalesce(p->>'model', ''), coalesce(p->>'kind', ''),
    left(coalesce(p->>'query', ''), 40), 1)
  on conflict (day, event, model, kind, query) do update set n = dp_fit_events.n + 1;
  return jsonb_build_object('ok', true);
end $$;

-- Admin report: usage counts and affiliate clicks per model and accessory kind (/go/fit/<brand>/<model>/<kind>).
create or replace function public.dp_fit_stats(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  with args as (select (now() at time zone 'Asia/Jerusalem')::date - greatest(1, least(coalesce((p->>'days')::integer, 30), 365)) as since),
  ev as (select * from dp_fit_events, args where day > args.since),
  clicks as (
    select split_part(page, '/', 4) || '/' || split_part(page, '/', 5) as model, split_part(page, '/', 6) as kind, count(*) n
    from dp_click_events, args
    where page like '/go/fit/%' and not is_test and created_at > args.since::timestamptz
    group by 1, 2)
  select jsonb_build_object(
    'totals', (select coalesce(jsonb_object_agg(event, n), '{}'::jsonb) from (select event, sum(n) n from ev group by event) t),
    'clicks', (select coalesce(sum(n), 0) from clicks),
    'by_model', coalesce((select jsonb_agg(to_jsonb(t) order by t.searches desc, t.model) from (
      select model, sum(n) filter (where event = 'search') searches, sum(n) filter (where event = 'no_results') no_results,
        coalesce((select sum(c.n) from clicks c where c.model = ev.model), 0) clicks
      from ev where model <> '' group by model limit 100) t), '[]'::jsonb),
    'no_results', coalesce((select jsonb_agg(to_jsonb(t) order by t.n desc) from (
      select model, kind, sum(n) n from ev where event = 'no_results' group by model, kind order by 3 desc limit 50) t), '[]'::jsonb),
    'missing_models', coalesce((select jsonb_agg(to_jsonb(t) order by t.n desc) from (
      select query, sum(n) n from ev where event = 'missing_model' group by query order by 2 desc limit 50) t), '[]'::jsonb),
    'clicks_by_model_kind', coalesce((select jsonb_agg(to_jsonb(c) order by c.n desc) from (select * from clicks order by n desc limit 100) c), '[]'::jsonb))
$$;

-- Price queue: unchanged for published products, plus products FIT currently shows,
-- so a FIT price is re-checked by product id on the same schedule and budget.
create or replace function public.dp_due_for_price(p jsonb) returns jsonb
language sql set search_path = public as $$
  select coalesce(jsonb_agg(product_id), '[]'::jsonb) from (
    select product_id from dp_products d
    where (d.status = 'published' or exists (select 1 from dp_fit_matches f where f.product_id = d.product_id))
      and (price_check_at is null or price_check_at < now() - make_interval(hours => coalesce((p->>'min_age_hours')::integer, 20)))
    order by price_check_at asc nulls first, orders desc nulls last
    limit coalesce((p->>'limit')::integer, 100)) t
$$;

do $$ declare f text; begin
  foreach f in array array['dp_fit_candidates(jsonb)', 'dp_fit_decisions_list(jsonb)', 'dp_fit_decide(jsonb)', 'dp_fit_sync(jsonb)',
    'dp_fit_track(jsonb)', 'dp_fit_stats(jsonb)', 'dp_due_for_price(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
