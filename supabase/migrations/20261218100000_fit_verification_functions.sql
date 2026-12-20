-- TACHLES FIT: service-role functions over dp_fit_verifications (2026-12-18). NOT applied to production: needs separate owner approval.
-- Requires 20261216100000_fit_verification_sources.sql (already applied). Additive: three new functions, no table or data change.
-- The app validates a record (lib/fit/verification-record.ts) before calling; the table constraints are the second line.
create or replace function public.dp_fit_verification_save(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare rid bigint;
begin
  if p->>'id' is not null then
    update dp_fit_verifications set
      model = p->>'model', variant = nullif(p->>'variant', ''), kind = p->>'kind', part_number = nullif(p->>'part_number', ''),
      source_url = nullif(p->>'source_url', ''), source_name = nullif(p->>'source_name', ''), checked_at = nullif(p->>'checked_at', '')::date,
      evidence = nullif(p->>'evidence', ''), limitations = nullif(p->>'limitations', ''), level = p->>'level',
      listing_id = nullif(p->>'listing_id', ''), listing_identity = coalesce(nullif(p->>'listing_identity', ''), 'none'),
      listing_evidence = nullif(p->>'listing_evidence', '')
    where id = (p->>'id')::bigint returning id into rid;
    if rid is null then raise exception 'VERIFICATION_NOT_FOUND' using errcode = 'P0002'; end if;
  else
    insert into dp_fit_verifications (model, variant, kind, part_number, source_url, source_name, checked_at, evidence, limitations, level,
      listing_id, listing_identity, listing_evidence)
    values (p->>'model', nullif(p->>'variant', ''), p->>'kind', nullif(p->>'part_number', ''), nullif(p->>'source_url', ''),
      nullif(p->>'source_name', ''), nullif(p->>'checked_at', '')::date, nullif(p->>'evidence', ''), nullif(p->>'limitations', ''),
      p->>'level', nullif(p->>'listing_id', ''), coalesce(nullif(p->>'listing_identity', ''), 'none'), nullif(p->>'listing_evidence', ''))
    returning id into rid;
  end if;
  return jsonb_build_object('id', rid);
end $$;

create or replace function public.dp_fit_verification_list(p jsonb) returns jsonb
language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from (
    select id, model, variant, kind, part_number, source_url, source_name, checked_at, evidence, limitations, level,
      listing_id, listing_identity, listing_evidence, created_at
    from dp_fit_verifications
    where (p->>'model' is null or model = p->>'model')
    order by id desc limit greatest(1, least(coalesce((p->>'limit')::integer, 200), 1000))) t
$$;

create or replace function public.dp_fit_verification_delete(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
begin
  delete from dp_fit_verifications where id = (p->>'id')::bigint;
  return jsonb_build_object('ok', true);
end $$;

do $$ declare f text; begin
  foreach f in array array['dp_fit_verification_save(jsonb)', 'dp_fit_verification_list(jsonb)', 'dp_fit_verification_delete(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
