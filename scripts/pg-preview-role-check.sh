#!/usr/bin/env bash
# Applies every migration to a scratch PostgreSQL database, then the PROPOSED read-only role and its permission
# tests, then the rollback. Usage: PGHOST=... PGPORT=... PGUSER=postgres scripts/pg-preview-role-check.sh
# Never point this at production: it creates and drops a scratch database.
set -euo pipefail
DB=tachles_preview_role_check
P=supabase/proposals/catalog-preview-role
psql -v ON_ERROR_STOP=1 -d postgres -qc "drop database if exists $DB" -c "create database $DB"
psql -v ON_ERROR_STOP=1 -d postgres -qc "do \$\$ begin
  if not exists (select from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if; end \$\$"
for f in supabase/migrations/*.sql; do psql -v ON_ERROR_STOP=1 -d $DB -q -f "$f" >/dev/null; done
psql -v ON_ERROR_STOP=1 -d $DB -q -f $P/01-role.sql
psql -v ON_ERROR_STOP=1 -d $DB -q -f $P/01-role.sql && echo "RE-APPLY OK (idempotent)"
psql -v ON_ERROR_STOP=1 -d $DB -f $P/02-permission-tests.sql
PGHOST=127.0.0.1 PREVIEW_DB=$DB node scripts/pg-preview-app-check.mjs
psql -v ON_ERROR_STOP=1 -d $DB -q -f $P/99-rollback.sql
psql -v ON_ERROR_STOP=1 -d $DB -tAc "select count(*) from pg_roles where rolname='dp_preview_ro'" | grep -qx 0 && echo "ROLLBACK OK: role removed"
psql -v ON_ERROR_STOP=1 -d $DB -q -f $P/01-role.sql && echo "RE-APPLY AFTER ROLLBACK OK"
psql -d postgres -qc "drop database $DB"
psql -d postgres -qc "drop role if exists dp_preview_ro" 
echo "PREVIEW ROLE CHECKS PASSED"
