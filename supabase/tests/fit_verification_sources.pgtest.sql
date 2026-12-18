\set ON_ERROR_STOP off
create temp table r(t text, ok bool);
do $$ declare ok bool; begin
  insert into public.dp_fit_verifications(model,kind,level) values ('dreame/x40-ultra','filter','possible');
  insert into r values ('possible without evidence allowed', true);
  begin insert into public.dp_fit_verifications(model,kind,level) values ('dreame/x40-ultra','filter','verified'); insert into r values ('verified without evidence rejected', false);
  exception when check_violation then insert into r values ('verified without evidence rejected', true); end;
  begin insert into public.dp_fit_verifications(model,kind,level,part_number,source_url,checked_at,evidence) values ('dreame/x40-ultra','filter','verified','RAA1-AB12','http://x.com/a',current_date,'quote quote'); insert into r values ('http source rejected', false);
  exception when check_violation then insert into r values ('http source rejected', true); end;
  begin insert into public.dp_fit_verifications(model,kind,level,part_number,source_url,checked_at,evidence,listing_id) values ('dreame/x40-ultra','filter','verified','RAA1-AB12','https://dreametech.com/p',current_date,'official quote','1005001234567'); insert into r values ('verified listing with identity none rejected', false);
  exception when check_violation then insert into r values ('verified listing with identity none rejected', true); end;
  begin insert into public.dp_fit_verifications(model,kind,level,part_number,source_url,checked_at,evidence,listing_id,listing_identity) values ('dreame/x40-ultra','filter','verified','RAA1-AB12','https://dreametech.com/p',current_date,'official quote','1005001234567','oem_sku_in_listing'); insert into r values ('fully evidenced verified accepted', true);
  exception when others then insert into r values ('fully evidenced verified accepted', false); end;
  begin insert into public.dp_fit_verifications(model,kind,level,checked_at) values ('dreame/x40-ultra','filter','possible',current_date+5); insert into r values ('future check date rejected', false);
  exception when check_violation then insert into r values ('future check date rejected', true); end;
end $$;
select t, ok from r;
select 'anon_select_denied', not has_table_privilege('anon','public.dp_fit_verifications','select');
select 'authenticated_select_denied', not has_table_privilege('authenticated','public.dp_fit_verifications','select');
select 'service_role_select', has_table_privilege('service_role','public.dp_fit_verifications','select');
select 'rls_on', relrowsecurity from pg_class where oid='public.dp_fit_verifications'::regclass;
