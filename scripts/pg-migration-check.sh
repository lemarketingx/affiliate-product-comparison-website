#!/usr/bin/env bash
# Applies every supabase/migrations/*.sql to a REAL PostgreSQL server (Supabase-style roles), then runs the
# TACHLES verification. Usage: PGHOST=... PGPORT=... PGUSER=postgres scripts/pg-migration-check.sh
# Never point this at production: it creates and drops a scratch database.
set -euo pipefail
DB=tachles_migration_check
psql -v ON_ERROR_STOP=1 -d postgres -qc "drop database if exists $DB" -c "create database $DB"
psql -v ON_ERROR_STOP=1 -d postgres -qc "do \$\$ begin
  if not exists (select from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if; end \$\$"
for f in supabase/migrations/*.sql; do echo "apply $f"; psql -v ON_ERROR_STOP=1 -d $DB -q -f "$f" >/dev/null; done
psql -v ON_ERROR_STOP=1 -d $DB -f supabase/tests/tachles_specs_events.pgtest.sql
psql -v ON_ERROR_STOP=1 -d $DB -f supabase/tests/commission_imports.pgtest.sql
echo "rollback check"; psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/rollbacks/20261213120000_tachles_specs_events.down.sql
psql -v ON_ERROR_STOP=1 -d $DB -tAc "select count(*) from pg_class where relname in ('dp_product_specs','dp_spec_changes','dp_project_events')" | grep -qx 0 && echo "ROLLBACK OK: tables removed"
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/migrations/20261213120000_tachles_specs_events.sql && echo "RE-APPLY OK (idempotent after rollback)"
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/rollbacks/20261214120000_commission_imports.down.sql && psql -d $DB -tAc "select count(*) from pg_class where relname like 'dp_commission%'" | grep -qx 0 && echo "COMMISSION ROLLBACK OK"
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/migrations/20261214120000_commission_imports.sql && echo "COMMISSION RE-APPLY OK"
psql -d postgres -qc "drop database $DB"
