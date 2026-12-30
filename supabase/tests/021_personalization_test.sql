-- Isolated local PostgreSQL only. No persistent fixtures.
begin;
do $$
begin
  if inet_server_addr() is not null or current_setting('listen_addresses') <> ''
     or current_setting('connected.local_restore',true) is distinct from 'verified' then
    raise exception 'Local verified copy required';
  end if;
end $$;

insert into public.schools(id,name,short_name) values ('dc-local-21','Fixture School','Test');
insert into auth.users(id,email,email_confirmed_at,is_anonymous,raw_user_meta_data)
select ('e9876532-a123-4000-8000-00000000000'||i)::uuid, 'dc-test-'||i||'@example.invalid',now(),false,
 jsonb_build_object('first_name','Fixture'||i,'school_id','dc-local-21','grade','9') from generate_series(1,3) i;

do $$
declare
 a constant uuid:='e9876532-a123-4000-8000-000000000001';
 b constant uuid:='e9876532-a123-4000-8000-000000000002';
 c constant uuid:='e9876532-a123-4000-8000-000000000003';
 project uuid;
 ev uuid;
 change jsonb;
 response jsonb;
begin
 insert into public.ideas(author_id,school_id,title,summary,description,topics,school_ids,status)
 values(a,'dc-local-21','Fixture','Demo','Only synthetic testing data here',array['arts'],array['dc-local-21'],'collecting') returning id into project;
 insert into public.events(title,start_at,host_school_id,school_ids,status) values
 ('{"de":"Test"}',now()+interval '2 days','dc-local-21',array['dc-local-21'],'planned') returning id into ev;
 insert into public.event_registrations(event_id,user_id,status) values (ev,b,'registered');
 update public.events set start_at=start_at+interval '1 hour' where id=ev;
 set local role anon;
 begin
  perform public.dc_personalization(a);
  raise exception 'anonymous RPC';
 exception when insufficient_privilege then null; end;
 reset role;
 set local role authenticated;
 perform set_config('request.jwt.claims',json_build_object('role','authenticated','sub',b)::text,true);
 begin
  perform public.dc_personalization(a);
  raise exception 'cross account';
 exception when insufficient_privilege then null; end;
 begin
  perform 1 from public.dc_preferences;
  raise exception 'direct read';
 exception when insufficient_privilege then null; end;
 change:=jsonb_build_array(jsonb_build_object('bucket','saved','item','idea:'||project,'enabled',true),
  jsonb_build_object('bucket','steps','item','skip','enabled',true),
  jsonb_build_object('bucket','read','item','soon|'||ev||'|2027-01-02T03:04:05Z|confirmed','enabled',true));
 perform public.dc_personalization(b,change);
 response:=public.dc_personalization(b,change);
 if jsonb_array_length(response#>'{prefs,saved}') is distinct from 1 or
    response#>>'{prefs,steps,0}' is distinct from 'skip' or response#>>'{prefs,read,0}' is null or
    not (response->'events' ? ev::text) then raise exception 'preferences'; end if;
 perform public.dc_personalization(b,jsonb_set(change,'{0,enabled}','false'));
 response:=public.dc_personalization(b,change,true);
 if response->'prefs' ? 'saved' then raise exception 'resurrected'; end if;
 perform public.project_request_join(project);
 perform set_config('request.jwt.claims',json_build_object('role','authenticated','sub',a)::text,true);
 response:=public.dc_personalization(a);
 if response->'prefs'<>'{}'::jsonb or response#>>'{projects,0,kind}' is distinct from 'incoming' then raise exception 'incoming';end if;
 perform public.project_review_request(project,b,false);
 perform set_config('request.jwt.claims',json_build_object('role','authenticated','sub',b)::text,true);
 if public.dc_personalization(b)#>>'{projects,0,kind}' is distinct from 'declined' then raise exception 'declined';end if;
 perform public.project_request_join(project);
 perform set_config('request.jwt.claims',json_build_object('role','authenticated','sub',a)::text,true);
 perform public.project_review_request(project,b,true);
 perform set_config('request.jwt.claims',json_build_object('role','authenticated','sub',b)::text,true);
 if public.dc_personalization(b)#>>'{projects,0,kind}' is distinct from 'member' then raise exception 'member';end if;
 perform set_config('request.jwt.claims',json_build_object('role','authenticated','sub',c)::text,true);
 response:=public.dc_personalization(c);
 if response->'projects'<>'[]'::jsonb or response->'prefs'<>'{}'::jsonb or response->'events'<>'{}'::jsonb then raise exception 'leak';end if;
 reset role;
 update public.ideas set status='submitted' where id=project;
 set local role authenticated;
 perform set_config('request.jwt.claims',json_build_object('role','authenticated','sub',b)::text,true);
 if public.dc_personalization(b,change)->'projects'<>'[]'::jsonb or public.dc_personalization(b)->'prefs' ? 'saved' then
   raise exception 'hidden';end if;
end $$;
rollback;
