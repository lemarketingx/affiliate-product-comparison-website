-- Rollback: archive then drop. Run only if the table holds no needed records, or export first.
drop table if exists public.dp_fit_verifications;
