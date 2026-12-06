-- TACHLES FIT VERIFY: every stored match keeps its basis for reuse and audit: the evidence text,
-- the source page (manufacturer's own page for a part-number match) and the date that source was checked.
-- Additive: dp_fit_sync ignored these keys before, so the app works before and after this migration.
alter table public.dp_fit_matches add column if not exists evidence text check (evidence is null or length(evidence) <= 300);
alter table public.dp_fit_matches add column if not exists source_url text check (source_url is null or source_url ~ '^https://[a-z0-9.-]+/');
alter table public.dp_fit_matches add column if not exists checked_at date;

create or replace function public.dp_fit_sync(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare n integer;
begin
  if jsonb_typeof(p->'matches') <> 'array' then raise exception 'matches must be an array' using errcode = '22023'; end if;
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
  return jsonb_build_object('ok', true, 'matches', n);
end $$;
revoke all on function public.dp_fit_sync(jsonb) from public, anon, authenticated;
grant execute on function public.dp_fit_sync(jsonb) to service_role;
