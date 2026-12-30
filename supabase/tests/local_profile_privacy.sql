-- Nur nach 011, 012, 013 und 017 in der neu angelegten lokalen Kopie.
-- Keine Anmeldung als existierende Person. Die Testkonten werden zurückgerollt.
begin;
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  idea uuid := gen_random_uuid();
  school text := 'local-' || gen_random_uuid()::text;
  offer uuid;
begin
  if inet_server_addr() is not null or current_setting('listen_addresses') <> ''
     or current_setting('connected.local_restore', true) is distinct from 'verified' then
    raise exception 'Nur für die isolierte lokale Wiederherstellung';
  end if;
  insert into public.schools (id, name, short_name) values (school, 'Testschule', 'TEST');
  insert into auth.users (id, email, email_confirmed_at, is_anonymous, raw_user_meta_data)
    select id, id::text || '@example.invalid', case when id <> c then now() end, false,
           jsonb_build_object('first_name', 'Test', 'school_id', school, 'grade', '8')
      from unnest(array[a,b,c]) as u(id);
  insert into public.ideas (id, author_id, school_id, title, summary, description, topics, school_ids, status)
    values (idea, a, school, 'Testprojekt', 'Kurztext', 'Fiktives Projekt für den Test',
            array['test'], array['test-target'], 'collecting');
  set local role anon;
  begin
    perform public.list_visible_ideas();
    raise exception 'Anon liest Ideen';
  exception when insufficient_privilege then null;
  end;
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text,true);
  perform public.save_profile_sharing(true, false, false, true, false);
  if not exists (select from public.list_visible_ideas() where id = idea and author_id = a) then
    raise exception 'Eigentümer erkennt die eigene Idee nicht';
  end if;
  insert into public.tutoring_entries(owner_id,school_id,kind,subject,topics,description,availability,languages,format)
    values (a,school,'offer','Test','Mathematik','Eine fiktive Testbeschreibung','Montag',array['de'],'online')
    returning id into offer;
  begin
    insert into public.idea_supports (idea_id,user_id) values (idea,a);
    raise exception 'Eigene Idee unterstützt';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claims', json_build_object('sub',c,'role','authenticated')::text,true);
  perform public.save_profile_sharing(true,true,true,true,true);
  if exists (select from public.list_public_profiles() where id = a)
     or exists (select from public.get_public_profile(a)) then
    raise exception 'Unbestätigtes Konto kann Profile finden';
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text,true);
  if exists (select from public.ideas where id = idea)
     or exists (select from public.list_public_profiles() where id = c)
     or exists (select from public.get_public_profile(c))
     or not exists (select from public.list_visible_ideas()
                    where id = idea and author_id is null and school_id is null)
     or not exists (select from public.tutoring_list_entries() where id = offer and school_id is null)
     or not exists (select from public.get_public_profile(a)
                    where school_id is null and projects->0->>'school_id' is null) then
    raise exception 'Direktzugriff, Verzeichnis oder Schulmaskierung fehlerhaft';
  end if;
  insert into public.idea_supports (idea_id,user_id) values (idea,b);
  perform public.project_request_join(idea);
  if exists (select from public.project_my_memberships() where idea_id = idea and school_id is not null) then
    raise exception 'Schule über Projektanfrage sichtbar';
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text,true);
  perform public.project_review_request(idea,b,true);
  perform public.save_profile_sharing(true,true,false,true,false);
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text,true);
  if not exists (select from public.list_visible_ideas()
                 where id = idea and school_id = school and author_id is null)
     or not exists (select from public.tutoring_list_entries() where id = offer and school_id = school) then
    raise exception 'Explizite Freigabe greift nicht';
  end if;
  perform public.save_profile_sharing(true,true,false,true,false);
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text,true);
  perform public.save_profile_sharing(false,false,false,false,false);
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text,true);
  if exists (select from public.get_public_profile(a))
     or exists (select from public.list_visible_ideas() where id = idea and school_id is not null)
     or exists (select from public.tutoring_list_entries() where id = offer and school_id is not null)
     or not exists (select from public.list_public_memberships(b) where idea_id = idea and school_id is null) then
    raise exception 'Widerruf greift nicht auf allen Wegen';
  end if;
  reset role;
end;
$$;
rollback;
