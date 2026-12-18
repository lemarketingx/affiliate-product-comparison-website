-- TACHLES 2.0 (2026-12-13): structured product specifications with verification, and anonymous
-- project/engine events. Additive only: new tables and dp_spec_* / dp_project_* functions.
-- NOT applied to production: the owner applies migrations. Rollback: supabase/rollbacks/.
-- Rules: no spec is verified without a source URL and a verification time; any edit to a verified
-- spec returns it to "unverified"; every change is logged. No AI-written values: this is data entry
-- and verification infrastructure only.

create table if not exists public.dp_product_specs (
  id bigint generated always as identity primary key,
  -- Link to a listing when the spec describes one; null for a manufacturer-level model record.
  source text check (source is null or source in ('aliexpress', 'ksp')),
  product_id text check (product_id is null or length(product_id) between 1 and 40),
  manufacturer text not null check (length(manufacturer) between 1 and 80),
  brand text check (brand is null or length(brand) <= 80),
  model text not null check (length(model) between 1 and 120),
  mpn text check (mpn is null or length(mpn) <= 80),
  gtin text check (gtin is null or gtin ~ '^[0-9]{8,14}$'),
  category text not null check (category ~ '^[a-z0-9-]{2,40}$'),
  subcategory text check (subcategory is null or subcategory ~ '^[a-z0-9-]{2,40}$'),
  -- Structured by the category schema in lib/tachles/specs.ts (validated by the app before writing).
  attrs jsonb not null default '{}' check (jsonb_typeof(attrs) = 'object' and pg_column_size(attrs) <= 8000),
  dimensions jsonb check (dimensions is null or jsonb_typeof(dimensions) = 'object'),
  package_contents text[] not null default '{}' check (cardinality(package_contents) <= 40),
  requires text[] not null default '{}' check (cardinality(requires) <= 40),
  limitations text[] not null default '{}' check (cardinality(limitations) <= 40),
  source_kind text check (source_kind is null or source_kind in ('manufacturer', 'supplier_feed', 'retailer', 'admin_entry')),
  source_url text check (source_url is null or source_url ~ '^https://'),
  verified_at timestamptz,
  status text not null default 'unverified' check (status in ('unverified', 'verified', 'disputed', 'rejected')),
  updated_at timestamptz not null default now(),
  -- The core honesty rule, enforced in the database too.
  constraint dp_spec_verified_needs_source check (status <> 'verified' or (source_url is not null and source_kind is not null and verified_at is not null))
);
create unique index if not exists dp_product_specs_identity on public.dp_product_specs (lower(manufacturer), lower(model), coalesce(lower(mpn), ''), coalesce(source, ''), coalesce(product_id, ''));
create index if not exists dp_product_specs_category on public.dp_product_specs (category, status);
create index if not exists dp_product_specs_product on public.dp_product_specs (source, product_id) where product_id is not null;

create table if not exists public.dp_spec_changes (
  id bigint generated always as identity primary key,
  spec_id bigint not null references public.dp_product_specs (id) on delete cascade,
  at timestamptz not null default now(),
  actor text not null check (length(actor) <= 60),
  action text not null check (action in ('create', 'edit', 'verify', 'dispute', 'reject')),
  note text check (note is null or length(note) <= 300)
);

-- Anonymous daily counts for the engines (no IP, cookie, user agent or visitor id), like dp_fit_events.
create table if not exists public.dp_project_events (
  day date not null,
  engine text not null check (engine in ('entry', 'project', 'fit', 'check', 'home')),
  event text not null check (event in (
    'search', 'no_results', 'project_started', 'questionnaire_completed', 'solution_generated', 'no_solution',
    'product_matched', 'product_rejected', 'alternative_selected', 'budget_changed', 'product_removed',
    'project_saved', 'project_shared', 'check_started', 'check_completed', 'home_item_added', 'home_return')),
  template text not null default '' check (template = '' or template ~ '^[a-z0-9-]{2,40}$'),
  n integer not null default 0 check (n >= 0),
  primary key (day, engine, event, template)
);

alter table public.dp_product_specs enable row level security;
alter table public.dp_spec_changes enable row level security;
alter table public.dp_project_events enable row level security;
revoke all on table public.dp_product_specs, public.dp_spec_changes, public.dp_project_events from public, anon, authenticated;
grant select, insert, update on table public.dp_product_specs, public.dp_project_events to service_role;
grant select, insert on table public.dp_spec_changes to service_role;
-- Only the two identity sequences this migration creates (no blanket grant on existing sequences).
grant usage, select on sequence public.dp_product_specs_id_seq, public.dp_spec_changes_id_seq to service_role;

-- Create or edit a spec. An edit always returns it to "unverified" (a person re-verifies).
create or replace function public.dp_spec_save(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare sid bigint; existed boolean := false;
begin
  if p->>'id' is not null then
    update dp_product_specs set
      manufacturer = coalesce(p->>'manufacturer', manufacturer), brand = coalesce(p->>'brand', brand),
      model = coalesce(p->>'model', model), mpn = coalesce(p->>'mpn', mpn), gtin = coalesce(p->>'gtin', gtin),
      category = coalesce(p->>'category', category), subcategory = coalesce(p->>'subcategory', subcategory),
      attrs = coalesce(p->'attrs', attrs), dimensions = coalesce(p->'dimensions', dimensions),
      package_contents = coalesce(array(select jsonb_array_elements_text(p->'package_contents')), package_contents),
      requires = coalesce(array(select jsonb_array_elements_text(p->'requires')), requires),
      limitations = coalesce(array(select jsonb_array_elements_text(p->'limitations')), limitations),
      source_kind = coalesce(p->>'source_kind', source_kind), source_url = coalesce(p->>'source_url', source_url),
      status = 'unverified', verified_at = null, updated_at = now()
    where id = (p->>'id')::bigint returning id into sid;
    if sid is null then raise exception 'SPEC_NOT_FOUND' using errcode = 'P0002'; end if;
    existed := true;
  else
    insert into dp_product_specs (source, product_id, manufacturer, brand, model, mpn, gtin, category, subcategory, attrs, dimensions,
      package_contents, requires, limitations, source_kind, source_url)
    values (p->>'source', p->>'product_id', p->>'manufacturer', p->>'brand', p->>'model', p->>'mpn', p->>'gtin', p->>'category',
      p->>'subcategory', coalesce(p->'attrs', '{}'), p->'dimensions',
      coalesce(array(select jsonb_array_elements_text(p->'package_contents')), '{}'),
      coalesce(array(select jsonb_array_elements_text(p->'requires')), '{}'),
      coalesce(array(select jsonb_array_elements_text(p->'limitations')), '{}'), p->>'source_kind', p->>'source_url')
    returning id into sid;
  end if;
  insert into dp_spec_changes (spec_id, actor, action, note)
  values (sid, left(coalesce(p->>'actor', 'admin'), 60), case when existed then 'edit' else 'create' end, left(p->>'note', 300));
  return jsonb_build_object('id', sid, 'status', 'unverified');
end $$;

-- Verify, dispute or reject. Verifying needs a source URL and kind (checked again by the table constraint).
create or replace function public.dp_spec_decide(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare decision text := p->>'decision'; sid bigint := (p->>'id')::bigint;
begin
  if decision not in ('verify', 'dispute', 'reject') then raise exception 'BAD_DECISION' using errcode = '22023'; end if;
  if decision = 'verify' then
    update dp_product_specs set status = 'verified', verified_at = now(), updated_at = now(),
      source_kind = coalesce(p->>'source_kind', source_kind), source_url = coalesce(p->>'source_url', source_url)
    where id = sid;
  else
    update dp_product_specs set status = case decision when 'dispute' then 'disputed' else 'rejected' end,
      verified_at = null, updated_at = now() where id = sid;
  end if;
  if not found then raise exception 'SPEC_NOT_FOUND' using errcode = 'P0002'; end if;
  insert into dp_spec_changes (spec_id, actor, action, note) values (sid, left(coalesce(p->>'actor', 'admin'), 60), decision, left(p->>'note', 300));
  return jsonb_build_object('id', sid, 'decision', decision);
end $$;

create or replace function public.dp_spec_list(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from (
    select id, source, product_id, manufacturer, brand, model, mpn, gtin, category, subcategory, attrs, dimensions,
      package_contents, requires, limitations, source_kind, source_url, verified_at, status, updated_at
    from dp_product_specs
    where (p->>'status' is null or status = p->>'status') and (p->>'category' is null or category = p->>'category')
    order by updated_at desc, id desc limit greatest(1, least(coalesce((p->>'limit')::integer, 100), 500))) t
$$;

-- Verification coverage per category: the admin view of "what is known".
create or replace function public.dp_spec_stats(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('category', category, 'status', status, 'n', n) order by category, status), '[]'::jsonb)
  from (select category, status, count(*) as n from dp_product_specs group by 1, 2) s
$$;

create or replace function public.dp_project_track(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
begin
  insert into dp_project_events (day, engine, event, template, n)
  values ((now() at time zone 'Asia/Jerusalem')::date, p->>'engine', p->>'event', coalesce(p->>'template', ''), 1)
  on conflict (day, engine, event, template) do update set n = dp_project_events.n + 1;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.dp_project_stats(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('engine', engine, 'event', event, 'template', template, 'n', n) order by engine, event, template), '[]'::jsonb)
  from (select engine, event, template, sum(n)::bigint as n from dp_project_events
        where day >= (now() at time zone 'Asia/Jerusalem')::date - greatest(1, least(coalesce((p->>'days')::integer, 30), 365))
        group by 1, 2, 3) s
$$;

do $$ declare f text; begin
  foreach f in array array['dp_spec_save(jsonb)', 'dp_spec_decide(jsonb)', 'dp_spec_list(jsonb)', 'dp_spec_stats(jsonb)',
    'dp_project_track(jsonb)', 'dp_project_stats(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
