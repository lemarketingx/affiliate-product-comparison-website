-- Rollback for migrations/20261207140000_fit_match_evidence.sql (run by hand only if needed).
-- Restores dp_fit_sync exactly as in 20261207120000_fit_engine.sql and drops the evidence columns.
-- Safe with either app version: the app sends the evidence keys, the old function ignores them.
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
revoke all on function public.dp_fit_sync(jsonb) from public, anon, authenticated;
grant execute on function public.dp_fit_sync(jsonb) to service_role;
alter table public.dp_fit_matches drop column if exists evidence, drop column if exists source_url, drop column if exists checked_at;
