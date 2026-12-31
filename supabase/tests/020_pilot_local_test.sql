-- Run only against the verified, socket-only disposable restore.
begin;
do $$
begin
  if inet_server_addr() is not null or current_setting('listen_addresses') <> ''
    or current_setting('connected.local_restore',true) is distinct from 'verified' then
    raise exception 'Local verified copy required';
  end if;
end $$;

insert into public.schools(id,name,short_name) values ('dc-local-4','Fixture School','Test');
insert into auth.users(id,email,email_confirmed_at,is_anonymous,raw_user_meta_data)
select ('e9876532-a123-4000-8000-00000000000'||i)::uuid, 'dc-pilot-'||i||'@example.invalid',now(),false,
 jsonb_build_object('first_name','Fixture'||i,'school_id','dc-local-4','grade','9') from generate_series(1,4) i;

do $$
declare
  a uuid := 'e9876532-a123-4000-8000-000000000001';
  b uuid := 'e9876532-a123-4000-8000-000000000002';
  reviewer uuid := 'e9876532-a123-4000-8000-000000000003';
  outsider uuid := 'e9876532-a123-4000-8000-000000000004';
  room uuid := (select id from public.chat_rooms where slug='general');
  nonce uuid := gen_random_uuid();
  msg uuid; other uuid; rep uuid; first_page record; older record;
begin
  insert into public.admins(user_id) values (reviewer),(outsider);
  update public.chat_config set enabled=true,pilot_users=array[a,b],pilot_reviewer=reviewer;
  if has_any_column_privilege('anon','public.dc_live','select')
    or has_table_privilege('authenticated','public.dc_live','insert,update,delete')
    or has_function_privilege('authenticated','public.dc_signal_change()','execute') then
    raise exception 'Live privileges';
  end if;
  perform set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated')::text,true);
  set local role authenticated;
  perform public.chat_join_room(room);
  select id into msg from public.chat_send_room_message(room,'Pilot message',nonce);
  if msg is distinct from (select id from public.chat_send_room_message(room,'Pilot message',nonce)) then
    raise exception 'Duplicate message';
  end if;
  select id into other from public.chat_send_room_message(room,'Other message',gen_random_uuid());
  select * into first_page from public.chat_room_messages(room,null,1);
  select * into older from public.chat_room_messages(room,first_page.created_at,1,first_page.id);
  if older.id is null or first_page.id <= older.id or first_page.created_at <> older.created_at then
    raise exception 'Timestamp tie';
  end if;
  reset role;
  set constraints all immediate;
  perform set_config('request.jwt.claims',json_build_object('sub',b,'role','authenticated')::text,true);
  set local role authenticated;
  if exists(select from public.dc_live) then raise exception 'Foreign signal'; end if;
  perform public.chat_join_room(room);
  rep := public.chat_report('message',msg,'other');
  perform public.chat_leave_room(room);
  begin
    perform public.chat_load_messages(room,null);
    raise exception 'Left room visible';
  exception when sqlstate 'DC042' then null;
  end;
  reset role;
  insert into public.chat_reports(reporter_id,target_type,target_user_id,category) values (outsider,'user',a,'spam');
  perform set_config('request.jwt.claims',json_build_object('sub',reviewer,'role','authenticated')::text,true);
  set local role authenticated;
  if (select role from public.chat_status()) <> 'reviewer'
    or (select count(*) from public.chat_mod_list_reports()) <> 1
    or (select id from public.chat_mod_report_context(rep,'Review pilot')) is distinct from msg then
    raise exception 'Reviewer scope';
  end if;
  begin
    perform public.chat_mod_delete_message(other,'Invalid delete');
    raise exception 'Reviewer deletion';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.chat_list_rooms();
    raise exception 'Reviewer room access';
  exception when sqlstate 'DC040' then null;
  end;
  perform public.chat_mod_resolve_report(rep,'resolved','Reviewed in pilot');
  reset role;
  if (select count(*) from public.chat_audit_log where actor_id=reviewer) <> 3 then raise exception 'Audit'; end if;
  update public.chat_config set pilot_reviewer=null;
  if public.chat_enabled_for(a) or public.chat_is_reviewer(reviewer) or public.chat_is_staff(outsider) then
    raise exception 'Revocation or role isolation';
  end if;
end $$;
rollback;
