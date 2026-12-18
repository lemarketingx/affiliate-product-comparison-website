-- Rollback for migrations/20261213120000_tachles_specs_events.sql (run by hand only if needed).
-- Drops only objects created by that migration. Spec and event data would be lost: export first if needed.
drop function if exists public.dp_project_stats(jsonb), public.dp_project_track(jsonb), public.dp_spec_stats(jsonb),
  public.dp_spec_list(jsonb), public.dp_spec_decide(jsonb), public.dp_spec_save(jsonb);
drop table if exists public.dp_project_events, public.dp_spec_changes, public.dp_product_specs;
