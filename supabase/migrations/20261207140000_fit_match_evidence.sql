-- TACHLES FIT VERIFY: every stored match keeps its basis for reuse and audit: the evidence text,
-- the source page (manufacturer's own page for a part-number match) and the date that source was checked.
-- Additive: dp_fit_sync ignored these keys before, so the app works before and after this migration.
-- Hardened sync (owner request 2026-12-07): an empty, partial or malformed payload changes nothing.
--   FIT_SYNC_EMPTY    no matches at all (a failed read must never wipe the stored matches)
--   FIT_SYNC_INVALID  any row with a bad id, model, level/method pair or kind, or an unknown product
--   FIT_SYNC_SHRINK   fewer than half of the stored matches (>= 50) unless allow_shrink (admin "sync now")
-- Admin decisions live in dp_fit_decisions, which this function never touches.
alter table public.dp_fit_matches add column if not exists evidence text check (evidence is null or length(evidence) <= 300);
alter table public.dp_fit_matches add column if not exists source_url text check (source_url is null or source_url ~ '^https://[a-z0-9.-]+/');
alter table public.dp_fit_matches add column if not exists checked_at date;

create or replace function public.dp_fit_sync(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare n integer; incoming integer; stored integer;
begin
  if p is null or jsonb_typeof(p->'matches') is distinct from 'array' then raise exception 'FIT_SYNC_INVALID'; end if;
  incoming := jsonb_array_length(p->'matches');
  if incoming = 0 then raise exception 'FIT_SYNC_EMPTY'; end if;
  if incoming > 20000 then raise exception 'FIT_SYNC_INVALID'; end if;
  if exists (
    select 1 from jsonb_array_elements(p->'matches') m
    where jsonb_typeof(m) is distinct from 'object'
      or coalesce(m->>'product_id', '') !~ '^[0-9]{4,24}$'
      or coalesce(m->>'model', '') !~ '^[a-z0-9-]{2,30}/[a-z0-9-]{1,40}$'
      or not ((m->>'level' = 'verified' and m->>'method' in ('manual', 'part_number'))
           or (m->>'level' = 'possible' and m->>'method' = 'seller_title'))
      or (m ? 'kinds' and jsonb_typeof(m->'kinds') is distinct from 'array')
      or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(m->'kinds') = 'array' then m->'kinds' else '[]'::jsonb end) k
                 where k not in ('filter', 'main_brush', 'side_brush', 'mop', 'dust_bag', 'maintenance_kit', 'spare_part'))
      or not exists (select 1 from dp_products d where d.product_id = m->>'product_id')
  ) then raise exception 'FIT_SYNC_INVALID'; end if;
  select count(*) into stored from dp_fit_matches;
  if stored >= 50 and incoming * 2 < stored and coalesce((p->>'allow_shrink')::boolean, false) is not true then
    raise exception 'FIT_SYNC_SHRINK';
  end if;
  delete from dp_fit_matches where true;
  insert into dp_fit_matches (product_id, model, level, method, kinds, evidence, source_url, checked_at, matched_at)
  select m->>'product_id', m->>'model', m->>'level', m->>'method',
    coalesce(array(select jsonb_array_elements_text(m->'kinds')), '{}'),
    left(nullif(m->>'evidence', ''), 300),
    case when m->>'source_url' ~ '^https://[a-z0-9.-]+/' then m->>'source_url' end,
    case when m->>'checked_at' ~ '^\d{4}-\d{2}-\d{2}$' then (m->>'checked_at')::date end,
    now()
  from jsonb_array_elements(p->'matches') m
  on conflict (product_id, model) do nothing;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'matches', n, 'previous', stored);
end $$;
revoke all on function public.dp_fit_sync(jsonb) from public, anon, authenticated;
grant execute on function public.dp_fit_sync(jsonb) to service_role;
