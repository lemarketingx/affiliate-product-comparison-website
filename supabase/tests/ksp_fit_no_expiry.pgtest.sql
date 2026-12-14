\set ON_ERROR_STOP on
\echo '== KSP offer with a 90-day-old price still reaches FIT, with its real observed_at'
insert into dp_provider_offers (provider, external_id, name, brand, price, currency, affiliate_url, data_source, observed_at, status)
values ('ksp', '990001', 'שקית אבק Roborock S8 filter', 'Roborock', 99, 'ILS', 'https://ksp.co.il/appkey/22461/item/990001', 'csv', now() - interval '90 days', 'published');
do $$ declare r jsonb; o jsonb; begin
  r := dp_fit_candidates('{"min_orders":100,"pause_days":14}'::jsonb);
  select x into o from jsonb_array_elements(r->'offers') x where x->>'external_id' = '990001';
  if o is null then raise exception 'OLD_KSP_OFFER_HIDDEN_FROM_FIT'; end if;
  if (o->>'observed_at')::timestamptz > now() - interval '89 days' then raise exception 'OBSERVED_AT_WAS_REFRESHED'; end if;
end $$;
delete from dp_provider_offers where external_id = '990001';
\echo 'ksp fit no-expiry OK'
