-- Nur Systemkataloge. In Staging nach jeder einzeln freigegebenen Migration prüfen.
-- Alle Zeilen bis einschließlich des aktuellen Schritts müssen ok=true liefern.
-- Spätere Schritte bleiben bis zur jeweiligen Installation false.
with tables(step, tbl, policies) as (
  values ('011','tutoring_entries',4), ('011','tutoring_requests',0), ('011','tutoring_saves',1),
         ('012','profile_sharing',1), ('013','idea_members',0),
         ('017','game_scores',0), ('017','game_runs',0), ('017','game_leaderboard_optin',0)
), functions(step, signature, app_access, definer) as (
  values
    ('011','dc_has_contact_data(text)',true,false),
    ('011','tutoring_touch_updated_at()',false,false),
    ('011','tutoring_can_save(uuid)',true,true),
    ('011','tutoring_list_entries()',true,true),
    ('011','tutoring_list_requests()',true,true),
    ('011','tutoring_send_request(uuid,text)',true,true),
    ('011','tutoring_respond_request(uuid,boolean,text)',true,true),
    ('011','tutoring_withdraw_request(uuid)',true,true),
    ('012','profile_sharing_touch()',false,false),
    ('012','save_profile_sharing(boolean,boolean,boolean,boolean,boolean)',true,true),
    ('012','get_my_activity_stats()',true,true),
    ('012','list_public_profiles()',true,true),
    ('012','get_public_profile(uuid)',true,true),
    ('013','project_request_join(uuid)',true,true),
    ('013','project_cancel_request(uuid)',true,true),
    ('013','project_leave(uuid)',true,true),
    ('013','project_review_request(uuid,uuid,boolean)',true,true),
    ('013','project_get_overview(uuid)',true,true),
    ('013','project_get_team(uuid)',true,true),
    ('013','project_my_memberships()',true,true),
    ('013','list_public_memberships(uuid)',true,true),
    ('017','game_max_plausible_score(text,double precision)',false,false),
    ('017','game_start_run(text)',true,true),
    ('017','game_submit_score(text,integer)',true,true),
    ('017','game_set_leaderboard_visibility(boolean)',true,true),
    ('017','game_my_status(text)',true,true),
    ('017','game_leaderboard(text)',true,true)
)
-- Zusätzliche RPCs als Teil der zugehörigen Tabellenprüfung (weiterhin 35 Ergebnisse).
, privacy(step, signature, app_access) as (
  values ('011','dc_school_visible(uuid)',false),
         ('012','dc_verified_account(uuid)',false),
         ('012','list_visible_ideas()',true),
         ('012','dc_can_support_idea(uuid)',true)
)
select t.step, t.tbl as object_name, coalesce(
  not exists (
    select 1 from privacy d
    left join pg_proc p on p.oid = to_regprocedure('public.' || d.signature)
    where d.step = t.step and (p.oid is null or not p.prosecdef
       or p.proconfig is distinct from array['search_path=""']
       or has_function_privilege('anon',p.oid,'execute')
       or has_function_privilege('authenticated',p.oid,'execute') <> d.app_access)
  )
  and (t.step <> '012' or exists (
    select from pg_policy where polrelid = to_regclass('public.ideas')
      and polname = 'ideas: direkte Abfrage nur eigene' and not polpermissive and polcmd = 'r'
  ))
  and c.relkind = 'r' and c.relrowsecurity
  and (select count(*) from pg_policy where polrelid = c.oid) = t.policies
  and not has_any_column_privilege('anon', c.oid, 'select,insert,update')
  and not has_table_privilege('anon', c.oid, 'delete,truncate')
  and (t.policies > 0 or (
    not has_any_column_privilege('authenticated', c.oid, 'select,insert,update')
    and not has_table_privilege('authenticated', c.oid, 'delete,truncate'))), false) as ok
from tables t left join pg_class c on c.oid = to_regclass('public.' || t.tbl)
union all
select f.step, f.signature, coalesce(
  p.prosecdef = f.definer and p.proconfig = array['search_path=""']
  and not has_function_privilege('anon', p.oid, 'execute')
  and has_function_privilege('authenticated', p.oid, 'execute') = f.app_access, false)
from functions f left join pg_proc p on p.oid = to_regprocedure('public.' || f.signature)
order by 1, 2;
