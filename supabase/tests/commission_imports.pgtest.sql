-- Real-PostgreSQL verification of 20261214120000_commission_imports.sql (run by scripts/pg-migration-check.sh).
\set ON_ERROR_STOP on
\echo '== RLS enabled on the three commission tables'
do $$ begin
  if (select count(*) from pg_class where relname in ('dp_commission_imports','dp_commissions','dp_commission_events') and relrowsecurity) <> 3 then raise exception 'RLS_MISSING'; end if;
end $$;
\echo '== anon and authenticated are locked out'
set role anon;
do $$ begin
  begin perform count(*) from dp_commissions; raise exception 'ANON_READ_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform dp_commission_dashboard('{}'::jsonb); raise exception 'ANON_FN_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform dp_commission_import('{}'::jsonb); raise exception 'ANON_IMPORT_ALLOWED'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
do $$ begin
  begin perform dp_commission_history('{}'::jsonb); raise exception 'AUTH_FN_ALLOWED'; exception when insufficient_privilege then null; end;
end $$;
reset role;
\echo '== service_role: import, duplicate re-import, cancellation, no unverified ILS conversion'
set role service_role;
do $$ declare r jsonb; n integer; begin
  r := dp_commission_import('{"provider":"aliexpress","file_name":"a.csv","file_kind":"csv","file_sha256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","rejected":[],"mapping":{},
    "rows":[{"order_id":"O1","status":"pending","commission":10,"currency":"USD"},{"order_id":"O2","status":"paid","commission":4,"currency":"USD","fx_rate":3.6,"fx_source":"BOI","fx_date":"2026-12-01"}]}'::jsonb);
  if (r->>'created')::int <> 2 then raise exception 'CREATE_FAILED %', r; end if;
  if (select ils_amount from dp_commissions where order_id = 'O1') is not null then raise exception 'ILS_WITHOUT_RATE'; end if;
  if (select ils_amount from dp_commissions where order_id = 'O2') <> 14.4 then raise exception 'ILS_WRONG'; end if;
  r := dp_commission_import('{"provider":"aliexpress","file_name":"a.csv","file_kind":"csv","file_sha256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","rejected":[],"mapping":{},
    "rows":[{"order_id":"O1","status":"pending","commission":10,"currency":"USD"}]}'::jsonb);
  if (r->>'unchanged')::int <> 1 then raise exception 'REIMPORT_NOT_IDEMPOTENT'; end if;
  r := dp_commission_import('{"provider":"aliexpress","file_name":"b.csv","file_kind":"csv","file_sha256":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","rejected":[],"mapping":{},
    "rows":[{"order_id":"O2","status":"canceled","commission":4,"currency":"USD"}]}'::jsonb);
  if (r->>'updated')::int <> 1 then raise exception 'CANCEL_NOT_RECORDED'; end if;
  select count(*) into n from dp_commissions; if n <> 2 then raise exception 'DUPLICATE_ROWS'; end if;
  if (dp_commission_dashboard('{}'::jsonb)->>'canceled_after_paid')::int <> 1 then raise exception 'DASHBOARD_WRONG'; end if;
  begin perform dp_commission_import('{"provider":"ksp","file_name":"k.csv","file_kind":"csv","file_sha256":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc","rows":[{"order_id":"K1","status":"paid","commission":1,"currency":"USD"}]}'::jsonb);
    raise exception 'KSP_USD_ALLOWED'; exception when others then if sqlerrm <> 'INVALID_CURRENCY' then raise; end if; end;
end $$;
reset role;
\echo 'commission_imports pgtest OK'

\echo '== service_role works with the focused sequence grants (no blanket grant)'
set session authorization service_role;
do $$ declare id1 bigint; begin
  insert into public.dp_commission_imports (provider, file_kind, rows_total) values ('ksp', 'csv', 0) returning id into id1;
  insert into public.dp_commission_events (provider, order_id, import_id, kind) values ('ksp', 'SEQTEST1', id1, 'created');
end $$;
reset session authorization;
do $$ begin
  if has_sequence_privilege('anon', 'public.dp_commission_events_id_seq', 'usage') or has_sequence_privilege('authenticated', 'public.dp_commission_imports_id_seq', 'select') then raise exception 'API_ROLE_SEQUENCE_ACCESS'; end if;
end $$;
