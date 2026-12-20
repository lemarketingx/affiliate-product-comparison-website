begin;
revoke all on all tables in schema public from dp_backup_ro;
revoke usage on schema public from dp_backup_ro;
drop owned by dp_backup_ro;
drop role if exists dp_backup_ro;
commit;
