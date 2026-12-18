-- Real-PostgreSQL verification of 20261213120000_tachles_specs_events.sql (run by scripts/pg-migration-check.sh).
-- Roles mirror Supabase: anon / authenticated must be locked out; service_role may use the dp_* functions.
\set ON_ERROR_STOP on
\echo '== RLS enabled on the three tables'
select relname, relrowsecurity from pg_class where relname in ('dp_product_specs','dp_spec_changes','dp_project_events') order by 1;
do $$ begin
  if (select count(*) from pg_class where relname in ('dp_product_specs','dp_spec_changes','dp_project_events') and relrowsecurity) <> 3 then raise exception 'RLS_MISSING'; end if;
end $$;

\echo '== anon and authenticated cannot read tables or call functions'
set role anon;
do $$ begin
  begin perform count(*) from dp_product_specs; raise exception 'ANON_READ_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform dp_spec_list('{}'::jsonb); raise exception 'ANON_FN_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform dp_project_track('{"engine":"check","event":"check_started"}'::jsonb); raise exception 'ANON_TRACK_ALLOWED'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
do $$ begin
  begin perform count(*) from dp_project_events; raise exception 'AUTH_READ_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform dp_spec_save('{}'::jsonb); raise exception 'AUTH_FN_ALLOWED'; exception when insufficient_privilege then null; end;
end $$;
reset role;

\echo '== service_role: verified needs a source; edit resets to unverified; history kept'
set role service_role;
do $$ declare sid bigint; r jsonb; begin
  r := dp_spec_save('{"manufacturer":"Acme","model":"C1","category":"camera-wireless","attrs":{"power":"solar"},"actor":"t"}'::jsonb);
  sid := (r->>'id')::bigint;
  begin perform dp_spec_decide(jsonb_build_object('id', sid, 'decision', 'verify')); raise exception 'VERIFIED_WITHOUT_SOURCE';
  exception when check_violation then null; end;
  perform dp_spec_decide(jsonb_build_object('id', sid, 'decision', 'verify', 'source_url', 'https://example.com/s', 'source_kind', 'manufacturer'));
  if (select status from dp_product_specs where id = sid) <> 'verified' then raise exception 'NOT_VERIFIED'; end if;
  perform dp_spec_save(jsonb_build_object('id', sid, 'attrs', '{"power":"battery"}'::jsonb));
  if (select status from dp_product_specs where id = sid) <> 'unverified' then raise exception 'EDIT_DID_NOT_RESET'; end if;
  if (select count(*) from dp_spec_changes where spec_id = sid) < 3 then raise exception 'HISTORY_MISSING'; end if;
  begin perform dp_project_track('{"engine":"nope","event":"search"}'::jsonb); raise exception 'BAD_ENGINE_ACCEPTED'; exception when check_violation then null; end;
  perform dp_project_track('{"engine":"check","event":"check_started"}'::jsonb);
  perform dp_project_track('{"engine":"check","event":"check_started"}'::jsonb);
  if (select n from dp_project_events where engine='check' and event='check_started') <> 2 then raise exception 'COUNT_WRONG'; end if;
end $$;
reset role;

\echo '== indexes exist and are used (seeded 20k rows)'
set role service_role;
insert into dp_product_specs (manufacturer, model, category, attrs, status, source_url, source_kind, verified_at)
  select 'M' || (g % 50), 'X' || g, 'camera-wireless', '{}'::jsonb, case when g % 10 = 0 then 'verified' else 'unverified' end,
         case when g % 10 = 0 then 'https://example.com' end, case when g % 10 = 0 then 'manufacturer' end, case when g % 10 = 0 then now() end
  from generate_series(1, 20000) g;
reset role;
analyze dp_product_specs;
set enable_seqscan = off;
explain (costs off) select * from dp_product_specs where category = 'camera-wireless' and status = 'unverified';
reset enable_seqscan;
\timing on
set role service_role;
select jsonb_array_length(dp_spec_list('{"status":"unverified","limit":300}'::jsonb));
select jsonb_array_length(dp_spec_stats('{}'::jsonb));
reset role;
\timing off
\echo 'ALL CHECKS PASSED'
