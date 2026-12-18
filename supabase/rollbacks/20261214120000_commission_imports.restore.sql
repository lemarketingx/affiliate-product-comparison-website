-- Restores archived commission data (from the .down.sql rollback) into the re-applied tables. Idempotent: existing rows win,
-- nothing is overwritten or deleted, the archive is kept until the owner drops it by hand.
begin;
do $$ begin
  if to_regclass('dp_archive.dp_commission_imports') is null then raise notice 'nothing to restore'; return; end if;
  if to_regclass('public.dp_commission_imports') is null then raise exception 'apply the commission migration first'; end if;
end $$;
insert into public.dp_commission_imports overriding system value select * from dp_archive.dp_commission_imports on conflict (id) do nothing;
insert into public.dp_commissions select * from dp_archive.dp_commissions on conflict (provider, order_id) do nothing;
insert into public.dp_commission_events overriding system value select * from dp_archive.dp_commission_events on conflict (id) do nothing;
select setval(pg_get_serial_sequence('public.dp_commission_imports', 'id'), greatest((select coalesce(max(id), 1) from public.dp_commission_imports), 1));
select setval(pg_get_serial_sequence('public.dp_commission_events', 'id'), greatest((select coalesce(max(id), 1) from public.dp_commission_events), 1));
commit;
