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
psql -v ON_ERROR_STOP=1 -d $DB -f supabase/tests/ksp_fit_no_expiry.pgtest.sql
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/rollbacks/20261215100000_ksp_fit_no_expiry.down.sql && psql -d $DB -tAc "select 1" >/dev/null && echo "KSP FIT ROLLBACK OK"
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/migrations/20261215100000_ksp_fit_no_expiry.sql && echo "KSP FIT RE-APPLY OK"
psql -v ON_ERROR_STOP=1 -d $DB -f supabase/tests/fit_verification_sources.pgtest.sql | tee /tmp/fitv.out; ! grep -E '\| f *$' /tmp/fitv.out >/dev/null || { echo "FIT VERIFICATION TESTS FAILED"; exit 1; }
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/rollbacks/20261216100000_fit_verification_sources.down.sql && psql -d $DB -tAc "select to_regclass('public.dp_fit_verifications')" | grep -qx "" && echo "FIT VERIFICATION ROLLBACK OK"
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/migrations/20261216100000_fit_verification_sources.sql && echo "FIT VERIFICATION RE-APPLY OK"
psql -v ON_ERROR_STOP=1 -d $DB -f supabase/tests/fit_verification_functions.pgtest.sql | tee /tmp/fitvf.out; ! grep -E '\| f *$' /tmp/fitvf.out >/dev/null || { echo "FIT VERIFICATION FUNCTION TESTS FAILED"; exit 1; }
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/rollbacks/20261218100000_fit_verification_functions.down.sql && echo "FIT VERIFICATION FUNCTIONS ROLLBACK OK"
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/migrations/20261218100000_fit_verification_functions.sql && echo "FIT VERIFICATION FUNCTIONS RE-APPLY OK"
echo "rollback check"; psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/rollbacks/20261213120000_tachles_specs_events.down.sql
psql -v ON_ERROR_STOP=1 -d $DB -tAc "select count(*) from pg_class where relname in ('dp_product_specs','dp_spec_changes','dp_project_events')" | grep -qx 0 && echo "ROLLBACK OK: tables removed"
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/migrations/20261213120000_tachles_specs_events.sql && echo "RE-APPLY OK (idempotent after rollback)"
C0=$(psql -d $DB -tAc "select (select count(*) from dp_commissions)||','||(select count(*) from dp_commission_imports)||','||(select count(*) from dp_commission_events)")
[ "$C0" != "0,0,0" ] || { echo "commission fixture rows missing before rollback"; exit 1; }
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/rollbacks/20261214120000_commission_imports.down.sql && psql -d $DB -tAc "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'dp_commission%'" | grep -qx 0 && echo "COMMISSION ROLLBACK OK (tables left public)"
C1=$(psql -d $DB -tAc "select (select count(*) from dp_archive.dp_commissions)||','||(select count(*) from dp_archive.dp_commission_imports)||','||(select count(*) from dp_archive.dp_commission_events)")
[ "$C0" = "$C1" ] && echo "COMMISSION DATA PRESERVED IN dp_archive ($C1)" || { echo "COMMISSION DATA LOST: $C0 vs $C1"; exit 1; }
psql -d $DB -tAc "select has_schema_privilege('anon','dp_archive','usage')" | grep -qx f && echo "ARCHIVE NOT REACHABLE BY anon"
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/migrations/20261214120000_commission_imports.sql && echo "COMMISSION RE-APPLY OK"
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/rollbacks/20261214120000_commission_imports.restore.sql
psql -v ON_ERROR_STOP=1 -d $DB -q -f supabase/rollbacks/20261214120000_commission_imports.restore.sql
C2=$(psql -d $DB -tAc "select (select count(*) from dp_commissions)||','||(select count(*) from dp_commission_imports)||','||(select count(*) from dp_commission_events)")
[ "$C0" = "$C2" ] && echo "COMMISSION RESTORE OK, twice, no duplicates ($C2)" || { echo "COMMISSION RESTORE MISMATCH: $C0 vs $C2"; exit 1; }
psql -d postgres -qc "drop database $DB"
