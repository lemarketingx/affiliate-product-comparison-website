-- Commission import (TACHLES 2.0): official provider reports only (AliExpress and KSP), any report currency kept as
-- reported, status changes and cancellations recorded, import history, click linkage by product id.
-- Not applied to production by this change; tested on pglite and PostgreSQL 16. Rollback: supabase/rollbacks/.
-- Estimated or sample figures are never inserted through this path. Clicks are not conversions.
begin;

create table if not exists public.dp_commission_imports (
  id bigint generated always as identity primary key,
  provider text not null check (provider in ('aliexpress', 'ksp')),
  file_name text check (file_name is null or length(file_name) <= 200),
  file_kind text not null check (file_kind in ('csv', 'xlsx')),
  file_sha256 text check (file_sha256 is null or file_sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  rows_total integer not null check (rows_total >= 0),
  rows_created integer not null default 0,
  rows_updated integer not null default 0,
  rows_unchanged integer not null default 0,
  rows_rejected integer not null default 0,
  rows_duplicate integer not null default 0,
  mapping jsonb not null default '{}'::jsonb,
  error_report jsonb not null default '[]'::jsonb check (jsonb_typeof(error_report) = 'array' and jsonb_array_length(error_report) <= 500)
);

create table if not exists public.dp_commissions (
  provider text not null check (provider in ('aliexpress', 'ksp')),
  order_id text not null check (order_id ~ '^[A-Za-z0-9._-]{1,40}$'),
  product_id text check (product_id is null or product_id ~ '^[0-9]{4,24}$'),
  ordered_at timestamptz,
  status text not null check (status in ('pending', 'paid', 'canceled')),
  -- Original figures exactly as the provider reported them.
  original_amount numeric(14,2) check (original_amount is null or original_amount >= 0),
  original_currency text not null check (original_currency in ('ILS', 'USD')),
  order_amount numeric(14,2) check (order_amount is null or order_amount >= 0),
  -- ILS equivalent only for a non-ILS report AND with the rate, its source and its date supplied by an admin.
  ils_amount numeric(14,2) check (ils_amount is null or ils_amount >= 0),
  fx_rate numeric(12,6) check (fx_rate is null or fx_rate > 0),
  fx_source text check (fx_source is null or fx_source ~ '^[A-Za-z0-9 _.:/-]{3,60}$'),
  fx_date date,
  tracking_param text check (tracking_param is null or length(tracking_param) <= 120),
  item_name text check (item_name is null or length(item_name) <= 200),
  first_import_id bigint references public.dp_commission_imports (id),
  last_import_id bigint references public.dp_commission_imports (id),
  imported_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (provider, order_id),
  check (provider <> 'ksp' or original_currency = 'ILS'),
  check (ils_amount is null or original_currency = 'ILS' or (fx_rate is not null and fx_source is not null and fx_date is not null))
);
create index if not exists dp_commissions_product_idx on public.dp_commissions (provider, product_id) where product_id is not null;
create index if not exists dp_commissions_ordered_idx on public.dp_commissions (ordered_at desc);

create table if not exists public.dp_commission_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  provider text not null,
  order_id text not null,
  import_id bigint references public.dp_commission_imports (id),
  kind text not null check (kind in ('created', 'status_changed', 'amount_changed')),
  old_status text, new_status text,
  old_amount numeric(14,2), new_amount numeric(14,2)
);
create index if not exists dp_commission_events_order_idx on public.dp_commission_events (provider, order_id, at desc);

alter table public.dp_commission_imports enable row level security;
alter table public.dp_commissions enable row level security;
alter table public.dp_commission_events enable row level security;

-- Which TACHLES engine a click came from, from the recorded click page. Unknown pages are "catalog".
create or replace function public.dp_click_engine(page text) returns text
language sql immutable set search_path = public as $$
  select case
    when page like '/go/fit/%' then 'fit'
    when page = '/go/check' then 'check'
    when page in ('/go/plan', '/go/mission') then 'project'
    else 'catalog' end
$$;

-- Import a validated batch. The server validated rows already; this re-checks what the database owns.
-- Same (provider, order_id) is an update: a status or amount change is logged, an identical row is "unchanged".
create or replace function public.dp_commission_import(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare
  prov text := p->>'provider'; it jsonb; ex public.dp_commissions%rowtype; imp bigint;
  c integer := 0; u integer := 0; same integer := 0; rej integer := coalesce(jsonb_array_length(p->'rejected'), 0);
  amt numeric; ils numeric; fxr numeric; fxs text; fxd date; cur text; st text;
  changes jsonb := '[]'::jsonb;
begin
  if prov not in ('aliexpress', 'ksp') then raise exception 'INVALID_PROVIDER'; end if;
  if jsonb_typeof(p->'rows') <> 'array' or jsonb_array_length(p->'rows') > 2000 then raise exception 'INVALID_ROWS'; end if;
  if p->>'file_kind' not in ('csv', 'xlsx') then raise exception 'INVALID_FILE_KIND'; end if;
  insert into dp_commission_imports (provider, file_name, file_kind, file_sha256, rows_total, rows_rejected, rows_duplicate, mapping, error_report)
    values (prov, left(p->>'file_name', 200), p->>'file_kind', p->>'file_sha256',
      jsonb_array_length(p->'rows') + rej, rej, coalesce((p->>'duplicates_in_file')::integer, 0), coalesce(p->'mapping', '{}'::jsonb),
      coalesce((select jsonb_agg(e) from (select e from jsonb_array_elements(coalesce(p->'rejected', '[]'::jsonb)) e limit 500) s), '[]'::jsonb))
    returning id into imp;
  for it in select * from jsonb_array_elements(p->'rows') loop
    st := it->>'status'; cur := it->>'currency'; amt := (it->>'commission')::numeric;
    if st not in ('pending', 'paid', 'canceled') then raise exception 'INVALID_STATUS'; end if;
    if cur not in ('ILS', 'USD') or (prov = 'ksp' and cur <> 'ILS') then raise exception 'INVALID_CURRENCY'; end if;
    ils := null; fxr := null; fxs := null; fxd := null;
    if cur = 'ILS' then ils := amt;
    elsif amt is not null and it ? 'fx_rate' and it->>'fx_rate' is not null then
      fxr := (it->>'fx_rate')::numeric; fxs := it->>'fx_source'; fxd := (it->>'fx_date')::date;
      if fxr is null or fxr <= 0 or fxs is null or fxd is null then raise exception 'FX_NOT_VERIFIED'; end if;
      ils := round(amt * fxr, 2);
    end if;
    select * into ex from dp_commissions where provider = prov and order_id = it->>'order_id' for update;
    if not found then
      insert into dp_commissions (provider, order_id, product_id, ordered_at, status, original_amount, original_currency, order_amount,
          ils_amount, fx_rate, fx_source, fx_date, tracking_param, item_name, first_import_id, last_import_id)
        values (prov, it->>'order_id', nullif(it->>'product_id', ''), (it->>'ordered_at')::timestamptz, st, amt, cur, (it->>'order_amount')::numeric,
          ils, fxr, fxs, fxd, left(it->>'tracking_param', 120), left(it->>'item_name', 200), imp, imp);
      insert into dp_commission_events (provider, order_id, import_id, kind, new_status, new_amount) values (prov, it->>'order_id', imp, 'created', st, amt);
      c := c + 1;
    elsif ex.status is distinct from st or ex.original_amount is distinct from amt then
      if ex.status is distinct from st then
        insert into dp_commission_events (provider, order_id, import_id, kind, old_status, new_status, old_amount, new_amount)
          values (prov, ex.order_id, imp, 'status_changed', ex.status, st, ex.original_amount, amt);
      end if;
      if ex.original_amount is distinct from amt then
        insert into dp_commission_events (provider, order_id, import_id, kind, old_status, new_status, old_amount, new_amount)
          values (prov, ex.order_id, imp, 'amount_changed', ex.status, st, ex.original_amount, amt);
      end if;
      update dp_commissions set status = st, original_amount = amt, original_currency = cur, order_amount = coalesce((it->>'order_amount')::numeric, order_amount),
        product_id = coalesce(nullif(it->>'product_id', ''), product_id), ordered_at = coalesce((it->>'ordered_at')::timestamptz, ordered_at),
        ils_amount = ils, fx_rate = fxr, fx_source = fxs, fx_date = fxd, last_import_id = imp, updated_at = now()
        where provider = prov and order_id = ex.order_id;
      changes := changes || jsonb_build_object('order_id', ex.order_id, 'from', ex.status, 'to', st, 'amount_from', ex.original_amount, 'amount_to', amt);
      u := u + 1;
    else
      update dp_commissions set last_import_id = imp where provider = prov and order_id = ex.order_id;
      same := same + 1;
    end if;
  end loop;
  update dp_commission_imports set rows_created = c, rows_updated = u, rows_unchanged = same where id = imp;
  return jsonb_build_object('import_id', imp, 'created', c, 'updated', u, 'unchanged', same, 'rejected', rej, 'changes', changes);
end $$;

-- Which of these orders are already stored (preview: "update" vs "new").
create or replace function public.dp_commission_existing(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('order_id', order_id, 'status', status, 'amount', original_amount)), '[]'::jsonb)
  from dp_commissions
  where provider = p->>'provider' and order_id in (select jsonb_array_elements_text(p->'order_ids'))
$$;

create or replace function public.dp_commission_history(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select id, provider, file_name, file_kind, left(file_sha256, 12) as file_sha12, created_at, rows_total, rows_created, rows_updated,
           rows_unchanged, rows_rejected, rows_duplicate, jsonb_array_length(error_report) as errors
    from dp_commission_imports order by created_at desc limit least(coalesce((p->>'limit')::integer, 20), 100)) x
$$;

create or replace function public.dp_commission_import_errors(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  select coalesce((select error_report from dp_commission_imports where id = (p->>'id')::bigint), '[]'::jsonb)
$$;

-- Revenue dashboard. Only imported provider reports are revenue. Currencies are never added together; the ILS
-- column holds only rows with an admin-supplied rate. Clicks are a different thing from orders: "linked" means
-- clicks on the same provider product id in the 30 days before the order, not proof of attribution.
create or replace function public.dp_commission_dashboard(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  with days as (select greatest(1, least(coalesce((p->>'days')::integer, 90), 730)) as n),
  c as (select * from dp_commissions, days where coalesce(ordered_at, imported_at) >= now() - make_interval(days => days.n)),
  link as (
    select c.provider, c.order_id,
      (select count(*) from dp_click_events k where k.provider = c.provider and k.product_id = c.product_id and c.ordered_at is not null
         and k.created_at between c.ordered_at - interval '30 days' and c.ordered_at and k.is_test is false)::integer as clicks_before,
      (select dp_click_engine(k.page) from dp_click_events k where k.provider = c.provider and k.product_id = c.product_id and c.ordered_at is not null
         and k.created_at between c.ordered_at - interval '30 days' and c.ordered_at and k.is_test is false order by k.created_at desc limit 1) as engine
    from c)
  select jsonb_build_object(
    'days', (select n from days),
    'totals', coalesce((select jsonb_agg(t order by provider, original_currency, status) from (
      select provider, original_currency, status, count(*)::integer as orders, coalesce(sum(original_amount), 0) as amount,
             coalesce(sum(ils_amount), 0) as ils_amount, count(ils_amount)::integer as with_ils
      from c group by 1, 2, 3) t), '[]'::jsonb),
    'monthly', coalesce((select jsonb_agg(m order by month desc) from (
      select to_char(coalesce(ordered_at, imported_at) at time zone 'Asia/Jerusalem', 'YYYY-MM') as month, provider, original_currency,
             coalesce(sum(original_amount) filter (where status = 'paid'), 0) as paid,
             coalesce(sum(original_amount) filter (where status = 'pending'), 0) as pending,
             coalesce(sum(original_amount) filter (where status = 'canceled'), 0) as canceled
      from c group by 1, 2, 3) m), '[]'::jsonb),
    'linked', jsonb_build_object(
      'orders', (select count(*)::integer from c),
      'with_product_id', (select count(*)::integer from c where product_id is not null),
      'with_clicks_before', (select count(*)::integer from link where clicks_before > 0)),
    'by_engine', coalesce((select jsonb_object_agg(coalesce(engine, 'unlinked'), n) from (
      select engine, count(*)::integer as n from link group by engine) e), '{}'::jsonb),
    'status_changes_30d', (select count(*)::integer from dp_commission_events where kind = 'status_changed' and at >= now() - interval '30 days'),
    'canceled_after_paid', (select count(*)::integer from dp_commission_events where kind = 'status_changed' and old_status = 'paid' and new_status = 'canceled')
  )
$$;

do $$ declare f text; begin
  foreach f in array array['dp_click_engine(text)', 'dp_commission_import(jsonb)', 'dp_commission_existing(jsonb)', 'dp_commission_history(jsonb)',
    'dp_commission_import_errors(jsonb)', 'dp_commission_dashboard(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
revoke all on public.dp_commission_imports, public.dp_commissions, public.dp_commission_events from public, anon, authenticated;
grant select, insert, update on public.dp_commission_imports, public.dp_commissions, public.dp_commission_events to service_role;
-- Only the two identity sequences this migration creates (no blanket grant on existing sequences).
grant usage, select on sequence public.dp_commission_imports_id_seq, public.dp_commission_events_id_seq to service_role;

commit;
