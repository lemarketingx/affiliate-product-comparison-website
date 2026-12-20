create temp table r2(t text, ok bool);
do $$ declare a jsonb; id1 bigint; begin
  a := dp_fit_verification_save('{"model":"dreame/x40-ultra","kind":"filter","level":"possible","limitations":"x"}'::jsonb);
  id1 := (a->>'id')::bigint;
  insert into r2 values ('save returns id', id1 is not null);
  insert into r2 values ('list returns it', jsonb_array_length(dp_fit_verification_list('{"model":"dreame/x40-ultra"}'::jsonb)) >= 1);
  perform dp_fit_verification_save(jsonb_build_object('id', id1, 'model','dreame/x40-ultra','kind','filter','level','verified','part_number','RAA1-AB12','source_url','https://dreametech.com/p','checked_at', current_date::text,'evidence','official quote','listing_id','1005001234567','listing_identity','oem_sku_in_listing','listing_evidence','RAA1-AB12 in title'));
  insert into r2 values ('update to verified', (select level from dp_fit_verifications where id=id1)='verified');
  begin perform dp_fit_verification_save('{"model":"dreame/x40-ultra","kind":"filter","level":"verified"}'::jsonb); insert into r2 values ('verified without evidence rejected', false);
  exception when check_violation then insert into r2 values ('verified without evidence rejected', true); end;
  begin perform dp_fit_verification_save('{"id":"999999","model":"dreame/x40-ultra","kind":"filter","level":"possible"}'::jsonb); insert into r2 values ('missing id rejected', false);
  exception when sqlstate 'P0002' then insert into r2 values ('missing id rejected', true); end;
  perform dp_fit_verification_delete(jsonb_build_object('id', id1));
  insert into r2 values ('delete', not exists (select 1 from dp_fit_verifications where id=id1));
end $$;
select t, ok from r2;
select 'anon_exec_denied', not has_function_privilege('anon','public.dp_fit_verification_save(jsonb)','execute');
select 'auth_exec_denied', not has_function_privilege('authenticated','public.dp_fit_verification_list(jsonb)','execute');
select 'svc_exec', has_function_privilege('service_role','public.dp_fit_verification_delete(jsonb)','execute');
