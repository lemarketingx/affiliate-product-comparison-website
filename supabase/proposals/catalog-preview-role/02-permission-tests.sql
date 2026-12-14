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

\echo '== exactly the seven read-only functions are executable (PUBLIC and inherited grants included)'
do $$ declare extra text; begin
  select string_agg(p.proname, ', ') into extra from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('dp_preview_ro', p.oid, 'execute') and p.prorettype <> 'trigger'::regtype -- trigger functions cannot be called from SQL
     and p.proname not in ('dp_catalog', 'dp_price_history', 'dp_offers_public_page', 'dp_offers_public_facets', 'dp_fit_candidates', 'dp_fit_decisions_list', 'dp_active_campaign', 'dp_offer_query');
  if extra is not null then raise exception 'EXTRA_EXECUTE: %', extra; end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
     and p.proname in ('dp_catalog', 'dp_price_history', 'dp_offers_public_page', 'dp_offers_public_facets', 'dp_fit_candidates', 'dp_fit_decisions_list', 'dp_active_campaign') and p.provolatile <> 's') then raise exception 'ALLOWED_FUNCTION_NOT_STABLE'; end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'dp_offer_query' and p.provolatile not in ('i', 's')) then raise exception 'HELPER_NOT_PURE'; end if;
  if false then raise exception 'ALLOWED_FUNCTION_NOT_STABLE'; end if;
end $$;

\echo '== no table privilege other than the granted columns; no table-level INSERT/UPDATE/DELETE/TRUNCATE anywhere'
do $$ declare t record; bad text; begin
  for t in select c.oid, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm') loop
    if has_table_privilege('dp_preview_ro', t.oid, 'insert') or has_table_privilege('dp_preview_ro', t.oid, 'update') or has_table_privilege('dp_preview_ro', t.oid, 'delete')
       or has_table_privilege('dp_preview_ro', t.oid, 'truncate') or has_table_privilege('dp_preview_ro', t.oid, 'references') or has_table_privilege('dp_preview_ro', t.oid, 'trigger') then
      raise exception 'WRITE_PRIVILEGE on %', t.relname;
    end if;
    if has_table_privilege('dp_preview_ro', t.oid, 'select') then raise exception 'TABLE_LEVEL_SELECT on % (only column grants allowed)', t.relname; end if;
  end loop;
  if has_schema_privilege('dp_preview_ro', 'public', 'create') then raise exception 'CAN_CREATE_IN_SCHEMA'; end if;
  if has_database_privilege('dp_preview_ro', current_database(), 'create') then raise exception 'CAN_CREATE_SCHEMA'; end if;
end $$;

\echo '== behaviour as dp_preview_ro'
set session authorization dp_preview_ro;
do $$ declare r jsonb; n integer; begin
  r := dp_catalog('{"limit": 10}'::jsonb);
  if jsonb_array_length(r) <> 1 then raise exception 'CATALOG_SHOULD_SHOW_ONE_PUBLISHED_ROW got %', jsonb_array_length(r); end if;
  perform dp_price_history('{"product_id": "1005001"}'::jsonb);
  perform dp_offers_public_page('{}'::jsonb); perform dp_offers_public_facets('{}'::jsonb);
  perform dp_fit_candidates('{"min_orders": 100, "pause_days": 14}'::jsonb); perform dp_fit_decisions_list('{}'::jsonb); perform dp_active_campaign('{}'::jsonb);
  select count(*) into n from dp_products; if n <> 2 then raise exception 'RLS_SHOULD_HIDE_UNPUBLISHED got %', n; end if;
  select count(*) into n from dp_price_snapshots; if n <> 1 then raise exception 'SNAPSHOT_RLS got %', n; end if;
  -- forbidden reads
  begin perform link_detail from dp_products; raise exception 'READ_LINK_DETAIL_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from dp_commissions; raise exception 'READ_COMMISSIONS_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from dp_click_events; raise exception 'READ_CLICKS_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from dp_project_events; raise exception 'READ_EVENTS_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from dp_provider_reports; raise exception 'READ_REPORTS_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from dp_commission_imports; raise exception 'READ_IMPORTS_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from dp_import_runs; raise exception 'READ_RUNS_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform 1 from auth.users; raise exception 'READ_USERS_ALLOWED'; exception when insufficient_privilege or invalid_schema_name or undefined_table then null; end;
  -- forbidden writes (privilege first; read-only default second)
  begin insert into dp_products (source, product_id, title) values ('x', 'y', 'z'); raise exception 'INSERT_ALLOWED'; exception when insufficient_privilege then null; end;
  begin update dp_products set price = 1; raise exception 'UPDATE_ALLOWED'; exception when insufficient_privilege then null; end;
  begin delete from dp_products; raise exception 'DELETE_ALLOWED'; exception when insufficient_privilege then null; end;
  begin truncate dp_products; raise exception 'TRUNCATE_ALLOWED'; exception when insufficient_privilege then null; end;
  begin create table dp_preview_probe (a int); raise exception 'CREATE_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform dp_offer_publish_eligible('{}'::jsonb); raise exception 'WRITE_FUNCTION_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform dp_commission_dashboard('{}'::jsonb); raise exception 'PRIVATE_FUNCTION_ALLOWED'; exception when insufficient_privilege then null; end;
  begin perform dp_fit_sync('{}'::jsonb); raise exception 'FIT_SYNC_ALLOWED'; exception when insufficient_privilege then null; end;
end $$;
\echo '== cannot become another role'
do $$ begin
  begin set role service_role; raise exception 'SET_ROLE_SERVICE_ALLOWED'; exception when insufficient_privilege then null; end;
  begin set role postgres; raise exception 'SET_ROLE_POSTGRES_ALLOWED'; exception when insufficient_privilege then null; end;
end $$;
-- default_transaction_read_only=on is a login-time role setting; it is verified in the role-attributes block above.
reset session authorization;
\echo 'catalog preview role permission tests OK'
