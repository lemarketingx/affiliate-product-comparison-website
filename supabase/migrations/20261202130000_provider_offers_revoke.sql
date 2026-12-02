-- Same privilege model as dp_products / dp_click_events: no table privileges for anon or
-- authenticated on the provider tables (RLS already returns nothing; this removes the grant too).
begin;
revoke all on table public.dp_provider_offers, public.dp_offer_log, public.dp_provider_reports from public, anon, authenticated;
commit;
