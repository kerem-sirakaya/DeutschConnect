-- Requires 001–013 (excluding gaps), no chat dependency. One transaction.
begin;
set local lock_timeout = '4s';
set local statement_timeout = '30s';

-- No client-facing table access. Negative rows prevent a later import from
-- resurrecting an item another device removed.
create table public.dc_preferences (
  user_id uuid not null references public.profiles(id) on delete cascade,
  bucket text not null check (bucket in ('saved','steps','read')),
  item text not null check (length(item) between 1 and 200),
  enabled boolean not null,
  primary key(user_id,bucket,item)
);
alter table public.dc_preferences enable row level security;
revoke all on public.dc_preferences from public, anon, authenticated;

-- One revision per event. Recipients are resolved against current registrations.
alter table public.events add column dc_changed_at timestamptz;
create function public.dc_stamp_event_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.start_at,new.status,new.location,new.duration_minutes,new.online)
     is distinct from (old.start_at,old.status,old.location,old.duration_minutes,old.online) then
    new.dc_changed_at := clock_timestamp();
  end if;
  return new;
end;
$$;
revoke all on function public.dc_stamp_event_change() from public, anon, authenticated;
create trigger dc_event_change before update of start_at,status,location,duration_minutes,online on public.events
  for each row execute function public.dc_stamp_event_change();

-- No caller-selected recipient. The explicit expected account also rejects
-- queued requests if the Supabase session changed before dispatch.
create function public.dc_personalization(p_account uuid, p_changes jsonb default '[]'::jsonb,
                                         p_import boolean default false)
returns jsonb language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare
  uid uuid := auth.uid();
  entry jsonb;
  b text;
  k text;
  flag boolean;
  target uuid;
begin
  if uid is null or uid is distinct from p_account or public.dc_verified_account(uid) is not true then
    raise exception 'Account required' using errcode='42501';
  end if;
  if jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes)>1500 then
    raise exception 'Invalid batch' using errcode='22023';
  end if;
  if jsonb_array_length(p_changes)>0 then
    perform pg_advisory_xact_lock(hashtextextended(uid::text, 21));
  end if;
  for entry in select value from jsonb_array_elements(p_changes) loop
    b := entry->>'bucket';
    k := entry->>'item';
    flag := (entry->>'enabled')::boolean;
    if b is null or k is null or flag is null or length(k)>200 or
       jsonb_typeof(entry->'enabled') is distinct from 'boolean' then
      raise exception 'Invalid change' using errcode='22023';
    end if;
    if b='saved' and k ~ '^(event|idea):[0-9a-f-]{36}$' then
      target := split_part(k,':',2)::uuid;
      if flag and not (
        (k='event:'||target and exists (select from public.events e where e.id=target and e.archived_at is null
          and e.status in ('planned','confirmed') and e.start_at>now())) or
        (k='idea:'||target and exists (select from public.ideas i where i.id=target
          and i.status in ('collecting','review','planned')))) then
        -- Same outcome for private, missing and expired content.
        continue;
      end if;
    elsif b='steps' and k in ('account','topics','privacy','explore','people','skip') then
      null;
    elsif b='read' and k ~ '^(incoming|member|declined|tutor_pending|tutor_accepted|tutor_declined|soon|updated|cancelled)[|][0-9a-f-]{36}[|][0-9TZ: .+|-]+(confirmed|planned)?$' then
      null;
    else
      raise exception 'Invalid preference' using errcode='22023';
    end if;
    insert into public.dc_preferences(user_id,bucket,item,enabled) values(uid,b,k,flag)
      on conflict (user_id,bucket,item) do update set enabled=excluded.enabled
      where not p_import and dc_preferences.enabled is distinct from excluded.enabled;
  end loop;

  -- Never copy titles, messages, profiles or requester identities into a feed.
  -- Membership decisions persist in 013, tutoring decisions in 011.
  return jsonb_build_object(
    'account',uid,
    'prefs',coalesce((select jsonb_object_agg(bucket,items) from (
      select bucket,jsonb_agg(item order by item) items from public.dc_preferences
      where user_id=uid and enabled group by bucket
    ) grouped),'{}'::jsonb),
    'projects',coalesce((select jsonb_agg(jsonb_build_object(
      'id',i.id,'kind',case when i.author_id=uid then 'incoming' else m.status end,
      'at',case when i.author_id=uid then m.requested_at else m.decided_at end))
      from public.idea_members m join public.ideas i on m.idea_id=i.id
      where i.status in ('collecting','review','planned')
        and ((i.author_id=uid and m.status='requested' and public.dc_verified_account(m.user_id))
          or (m.user_id=uid and m.status in ('member','declined') and m.decided_at is not null))
    ),'[]'::jsonb),
    'events',coalesce((select jsonb_object_agg(e.id,e.dc_changed_at)
      from public.events e join public.event_registrations r on r.event_id=e.id
      where r.user_id=uid and e.archived_at is null and e.dc_changed_at>r.created_at
        and e.status in ('planned','confirmed','cancelled')
    ),'{}'::jsonb)
  );
end;
$$;
revoke all on function public.dc_personalization(uuid,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.dc_personalization(uuid,jsonb,boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
