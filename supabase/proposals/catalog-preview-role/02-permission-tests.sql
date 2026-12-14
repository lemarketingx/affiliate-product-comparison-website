-- Permission tests for dp_preview_ro. Run on a scratch database that already has every migration and 01-role.sql.
-- Run as a superuser: scripts/pg-preview-role-check.sh does it. Nothing here touches production.
\set ON_ERROR_STOP on
\echo '== fixture rows (superuser)'
insert into dp_products (source, product_id, title, title_language, brand, category_slug, category_label, image, product_url, affiliate_url, orders, status, price, currency, price_observed_at, commission_rate)
values ('aliexpress', '1005001', 'fixture published', 'source', 'Acme', 'tech', 'Tech', 'https://example.invalid/a.jpg', 'https://example.invalid/p1', 'https://example.invalid/a1', 500, 'published', 10, 'ILS', now(), 9.5),
       ('aliexpress', '1005002', 'fixture unpublished', 'source', 'Acme', 'tech', 'Tech', 'https://example.invalid/b.jpg', 'https://example.invalid/p2', 'https://example.invalid/a2', 500, 'unpublished', 10, 'ILS', now(), 9.5),
       ('aliexpress', '1005003', 'fixture rejected for fit', 'source', 'Acme', 'tech', 'Tech', 'https://example.invalid/c.jpg', 'https://example.invalid/p3', 'https://example.invalid/a3', 500, 'rejected', 10, 'ILS', now(), 9.5)
on conflict do nothing;
insert into dp_price_snapshots (source, product_id, observed_at, method, price, currency) values ('aliexpress', '1005001', now(), 'detail', 10, 'ILS'), ('aliexpress', '1005002', now(), 'detail', 11, 'ILS');
insert into dp_commissions (provider, order_id, status, original_amount, original_currency) values ('aliexpress', 'SECRET1', 'paid', 5, 'USD');
insert into dp_click_events (source, provider, product_id, page) values ('catalog', 'aliexpress', '1005001', '/go/1005001');
insert into dp_project_events (day, engine, event, n) values (current_date, 'check', 'check_started', 1);

\echo '== role attributes: no superuser, no bypassrls, no membership, read-only by default'
do $$ declare r pg_roles%rowtype; begin
  select * into r from pg_roles where rolname = 'dp_preview_ro';
  if r.rolsuper or r.rolbypassrls or r.rolcreatedb or r.rolcreaterole or r.rolreplication or r.rolinherit then raise exception 'ROLE_TOO_POWERFUL'; end if;
  if exists (select 1 from pg_auth_members where member = r.oid) then raise exception 'ROLE_HAS_MEMBERSHIPS'; end if;
  if not exists (select 1 from pg_db_role_setting s where s.setrole = r.oid and 'default_transaction_read_only=on' = any (s.setconfig)) then raise exception 'NOT_READ_ONLY_BY_DEFAULT'; end if;
end $$;

\echo '== EXECUTE: exactly the seven dp_preview wrappers (+strip) and nothing in public (PUBLIC and inherited grants included)'
do $$ declare extra text; begin
  select string_agg(n.nspname || '.' || p.proname, ', ') into extra from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname not in ('pg_catalog', 'information_schema') and has_function_privilege('dp_preview_ro', p.oid, 'execute') and p.prorettype <> 'trigger'::regtype
     and not (n.nspname = 'dp_preview' and p.proname in ('dp_catalog', 'dp_price_history', 'dp_offers_public_page', 'dp_offers_public_facets', 'dp_fit_candidates', 'dp_fit_decisions_list', 'dp_active_campaign', 'strip', 'pick', 'args'));
  if extra is not null then raise exception 'EXTRA_EXECUTE: %', extra; end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'dp_preview' and p.proname not in ('strip', 'pick', 'args') and p.provolatile <> 's') then raise exception 'WRAPPER_NOT_STABLE'; end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'dp_preview' and (p.proconfig is null or not ('search_path=""' = any (p.proconfig)))) then raise exception 'WRAPPER_SEARCH_PATH_NOT_PINNED'; end if;
  -- every public function the wrappers call must itself be STABLE (no writes)
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
     and p.proname in ('dp_catalog', 'dp_price_history', 'dp_offers_public_page', 'dp_offers_public_facets', 'dp_fit_candidates', 'dp_fit_decisions_list', 'dp_active_campaign') and p.provolatile <> 's') then raise exception 'WRAPPED_FUNCTION_NOT_STABLE'; end if;
end $$;
\echo '== SECURITY DEFINER inventory in dp_preview: only the seven wrappers; none has dynamic SQL'
do $$ declare n int; begin
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'dp_preview' and p.prosecdef;
  if n <> 7 then raise exception 'UNEXPECTED_DEFINER_COUNT %', n; end if;
  if exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'dp_preview' and p.prosrc ~* '(execute|format\()') then raise exception 'DYNAMIC_SQL_IN_WRAPPER'; end if;
end $$;

\echo '== no table or column privilege anywhere (public, dp_preview, other schemas)'
do $$ declare t record; bad text; begin
  for t in select c.oid, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname not in ('pg_catalog', 'information_schema', 'pg_toast') and c.relkind in ('r', 'p', 'v', 'm', 'f') loop
    if has_table_privilege('dp_preview_ro', t.oid, 'insert') or has_table_privilege('dp_preview_ro', t.oid, 'update') or has_table_privilege('dp_preview_ro', t.oid, 'delete')
       or has_table_privilege('dp_preview_ro', t.oid, 'truncate') or has_table_privilege('dp_preview_ro', t.oid, 'references') or has_table_privilege('dp_preview_ro', t.oid, 'trigger') then
      raise exception 'WRITE_PRIVILEGE on %', t.relname;
    end if;
    if has_any_column_privilege('dp_preview_ro', t.oid, 'select') then raise exception 'ANY_SELECT on % (the role has no table or column access)', t.relname; end if;
  end loop;
  if has_schema_privilege('dp_preview_ro', 'public', 'create') then raise exception 'CAN_CREATE_IN_SCHEMA'; end if;
  if has_database_privilege('dp_preview_ro', current_database(), 'create') then raise exception 'CAN_CREATE_SCHEMA'; end if;
end $$;

\echo '== ownership: wrappers are owned by a superuser/owner, never by the preview role; role cannot create in dp_preview'
do $$ begin
  if exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'dp_preview' and pg_get_userbyid(p.proowner) = 'dp_preview_ro') then raise exception 'WRAPPER_OWNED_BY_PREVIEW_ROLE'; end if;
  if has_schema_privilege('dp_preview_ro', 'dp_preview', 'create') then raise exception 'CAN_CREATE_IN_DP_PREVIEW'; end if;
  if exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'dp_preview' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))) then raise exception 'API_ROLES_CAN_EXECUTE_WRAPPERS'; end if;
  if has_schema_privilege('anon', 'dp_preview', 'usage') or has_schema_privilege('authenticated', 'dp_preview', 'usage') then raise exception 'API_ROLES_CAN_USE_SCHEMA'; end if;
end $$;

\echo '== future schema change: a NEW column is not returned by any wrapper until it is allow-listed'
alter table dp_products add column future_secret text default 'LEAK_ME';
alter table dp_provider_offers add column future_secret text default 'LEAK_ME';
alter table dp_fit_decisions add column future_secret text default 'LEAK_ME';
insert into dp_provider_offers (provider, external_id, name, price, currency, affiliate_url, data_source, observed_at, status, commission_percent, commission_amount)
  values ('ksp', '990002', 'future leak fixture', 5, 'ILS', 'https://ksp.co.il/appkey/22461/item/990002', 'csv', now(), 'published', 7, 3.5);
insert into dp_fit_decisions (product_id, model, decision, kinds, origin, note) values ('1005001', 'roborock/s8', 'approve', '{dust_bag}', 'compatible', 'PRIVATE NOTE');
do $$ declare j text; begin
  j := dp_preview.dp_catalog('{}'::jsonb)::text || dp_preview.dp_offers_public_page('{}'::jsonb)::text || dp_preview.dp_fit_candidates('{"min_orders":100}'::jsonb)::text
    || dp_preview.dp_fit_decisions_list('{}'::jsonb)::text || dp_preview.dp_offers_public_facets('{}'::jsonb)::text;
  if j like '%LEAK_ME%' or j like '%future_secret%' then raise exception 'NEW_COLUMN_LEAKED'; end if;
  if j like '%PRIVATE NOTE%' then raise exception 'DECISION_NOTE_LEAKED'; end if;
  if j like '%commission%' then raise exception 'COMMISSION_LEAKED'; end if;
  if dp_preview.dp_offers_public_page('{}'::jsonb)::text not like '%future leak fixture%' then raise exception 'ALLOWLIST_TOO_STRICT_OFFER_MISSING'; end if;
  if dp_preview.dp_fit_decisions_list('{}'::jsonb)::text not like '%roborock/s8%' then raise exception 'ALLOWLIST_TOO_STRICT_DECISION_MISSING'; end if;
end $$;
alter table dp_products drop column future_secret;
alter table dp_provider_offers drop column future_secret;
alter table dp_fit_decisions drop column future_secret;
delete from dp_provider_offers where external_id = '990002';
delete from dp_fit_decisions where note = 'PRIVATE NOTE';

\echo '== future TOP-LEVEL and nested keys in the source functions are not returned; input is allow-listed'
alter function public.dp_offers_public_page(jsonb) rename to dp_offers_public_page_orig;
alter function public.dp_offers_public_facets(jsonb) rename to dp_offers_public_facets_orig;
create function public.dp_offers_public_page(p jsonb) returns jsonb language sql stable as $f$
  select public.dp_offers_public_page_orig(p) || jsonb_build_object('leak_top', 'LEAK_TOP', 'echo_args', p) $f$;
create function public.dp_offers_public_facets(p jsonb) returns jsonb language sql stable as $f$
  select public.dp_offers_public_facets_orig(p) || jsonb_build_object('leak_top', 'LEAK_TOP', 'brand_extra', jsonb_build_object('deep', jsonb_build_object('commission_x', 1, 'LEAK_DEEP', 1)), 'echo_args', p) $f$;
do $$ declare j text; begin
  j := dp_preview.dp_offers_public_page('{"limit": 5, "evil_param": "LEAK_PARAM"}'::jsonb)::text || dp_preview.dp_offers_public_facets('{"q": "x", "evil_param": "LEAK_PARAM"}'::jsonb)::text;
  if j like '%LEAK_TOP%' or j like '%LEAK_DEEP%' or j like '%echo_args%' or j like '%LEAK_PARAM%' or j like '%brand_extra%' then raise exception 'TOP_LEVEL_OR_INPUT_LEAK %', j; end if;
  if dp_preview.args('{"limit":1,"evil":2}'::jsonb, array['limit']) <> '{"limit":1}'::jsonb then raise exception 'ARGS_NOT_FILTERED'; end if;
  if dp_preview.args('[1]'::jsonb, array['limit']) <> '{}'::jsonb or dp_preview.args(null, array['limit']) <> '{}'::jsonb then raise exception 'ARGS_NONOBJECT'; end if;
  if (select array_agg(k order by k) from jsonb_object_keys(dp_preview.dp_offers_public_page('{}'::jsonb)) k) <> array['items','total'] then raise exception 'PAGE_TOP_KEYS'; end if;
  if (select array_agg(k order by k) from jsonb_object_keys(dp_preview.dp_offers_public_facets('{}'::jsonb)) k) <> array['brand','cat','price_updated_max','price_updated_min','sale','tc','total'] then raise exception 'FACET_TOP_KEYS'; end if;
end $$;
drop function public.dp_offers_public_page(jsonb);
drop function public.dp_offers_public_facets(jsonb);
alter function public.dp_offers_public_page_orig(jsonb) rename to dp_offers_public_page;
alter function public.dp_offers_public_facets_orig(jsonb) rename to dp_offers_public_facets;

\echo '== behaviour as dp_preview_ro'
set session authorization dp_preview_ro;
do $$ declare r jsonb; n integer; begin
  r := dp_preview.dp_catalog('{"limit": 10}'::jsonb);
  if jsonb_array_length(r) <> 1 then raise exception 'CATALOG_SHOULD_SHOW_ONE_PUBLISHED_ROW got %', jsonb_array_length(r); end if;
  if r::text ~ 'commission' then raise exception 'COMMISSION_LEAKED_IN_CATALOG: %', r; end if;
  perform dp_preview.dp_price_history('{"product_id": "1005001"}'::jsonb);
  r := dp_preview.dp_offers_public_page('{}'::jsonb); if r::text ~ 'commission' then raise exception 'COMMISSION_LEAKED_IN_OFFERS'; end if;
  r := dp_preview.dp_offers_public_facets('{}'::jsonb); if r::text ~ 'commission' then raise exception 'COMMISSION_LEAKED_IN_FACETS'; end if;
  r := dp_preview.dp_fit_candidates('{"min_orders": 100, "pause_days": 14}'::jsonb); if r::text ~ 'commission' then raise exception 'COMMISSION_LEAKED_IN_FIT'; end if;
  perform dp_preview.dp_fit_decisions_list('{}'::jsonb); perform dp_preview.dp_active_campaign('{}'::jsonb);
  -- strip works at depth
  r := dp_preview.strip('{"a":{"commission_rate":1,"b":[{"fields":{"x":1},"keep":2}]},"revenue":5}'::jsonb);
  if r <> '{"a":{"b":[{"keep":2}]}}'::jsonb then raise exception 'STRIP_WRONG %', r; end if;
  -- direct table access is impossible
  begin perform 1 from public.dp_products; raise exception 'PRODUCTS_READABLE'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.dp_provider_offers; raise exception 'OFFERS_READABLE'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.dp_price_snapshots; raise exception 'SNAPSHOTS_READABLE'; exception when insufficient_privilege then null; end;
  begin perform commission_rate from public.dp_products; raise exception 'COMMISSION_RATE_READABLE'; exception when insufficient_privilege then null; end;
  begin perform fields from public.dp_price_snapshots; raise exception 'FIELDS_READABLE'; exception when insufficient_privilege then null; end;
  -- hostile input: injection strings, wrong types, absurd sizes. Each call may return or raise a data-type error; none may change data or read other tables.
  begin perform dp_preview.dp_offers_public_page('{"q": "x''; drop table public.dp_products; --", "brand": "'' or 1=1 --", "sort": "price_asc; delete from dp_products"}'::jsonb); exception when others then null; end;
  begin perform dp_preview.dp_offers_public_page('{"limit": "1; select pg_sleep(100)", "offset": "-5"}'::jsonb); exception when others then null; end;
  begin perform dp_preview.dp_offers_public_page('{"limit": 1000000000, "offset": 99999999999}'::jsonb); exception when others then null; end;
  begin perform dp_preview.dp_catalog('{"limit": "abc"}'::jsonb); exception when others then null; end;
  begin perform dp_preview.dp_price_history('{"product_id": "1'' union select 1 --", "limit": 99999999}'::jsonb); exception when others then null; end;
  begin perform dp_preview.dp_catalog('[]'::jsonb); exception when others then null; end;
  begin perform dp_preview.dp_catalog(null); exception when others then null; end;
  begin perform dp_preview.dp_offers_public_facets(('{"q": "' || repeat('a', 100000) || '"}')::jsonb); exception when others then null; end;
  -- forbidden reads
  begin perform link_detail from public.dp_products; raise exception 'READ_LINK_DETAIL_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.dp_commissions; raise exception 'READ_COMMISSIONS_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.dp_click_events; raise exception 'READ_CLICKS_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.dp_project_events; raise exception 'READ_EVENTS_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.dp_provider_reports; raise exception 'READ_REPORTS_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.dp_commission_imports; raise exception 'READ_IMPORTS_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.dp_import_runs; raise exception 'READ_RUNS_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from auth.users; raise exception 'READ_USERS_ALLOWED'; exception when insufficient_privilege or invalid_schema_name or undefined_table then null; end;
  -- forbidden writes (privilege first; read-only default second)
  begin insert into public.dp_products (source, product_id, title) values ('x', 'y', 'z'); raise exception 'INSERT_ALLOWED'; exception when insufficient_privilege then null; end;
  begin update public.dp_products set price = 1; raise exception 'UPDATE_ALLOWED'; exception when insufficient_privilege then null; end;
  begin delete from public.dp_products; raise exception 'DELETE_ALLOWED'; exception when insufficient_privilege then null; end;
  begin truncate public.dp_products; raise exception 'TRUNCATE_ALLOWED'; exception when insufficient_privilege then null; end;
  begin create table dp_preview_probe (a int); raise exception 'CREATE_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform public.dp_catalog('{}'::jsonb); raise exception 'PUBLIC_FUNCTION_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform public.dp_offer_publish_eligible('{}'::jsonb); raise exception 'WRITE_FUNCTION_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform public.dp_commission_dashboard('{}'::jsonb); raise exception 'PRIVATE_FUNCTION_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform public.dp_fit_sync('{}'::jsonb); raise exception 'FIT_SYNC_ALLOWED'; exception when insufficient_privilege then null; end;
end $$;
\echo '== cannot become another role'
do $$ begin
  begin set role service_role; raise exception 'SET_ROLE_SERVICE_ALLOWED'; exception when insufficient_privilege then null; end;
  begin set role postgres; raise exception 'SET_ROLE_POSTGRES_ALLOWED'; exception when insufficient_privilege then null; end;
end $$;
-- default_transaction_read_only=on is a login-time role setting; it is verified in the role-attributes block above.
reset session authorization;
do $$ begin if (select count(*) from dp_products) < 3 then raise exception 'DATA_CHANGED_BY_HOSTILE_INPUT'; end if; end $$;
\echo 'catalog preview role permission tests OK'
