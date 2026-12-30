// Statische Regressionstests. Kein SQL wird ausgeführt und kein Client initialisiert.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../supabase/' + path, import.meta.url), 'utf8')
  .replace(/--[^\n]*/g, '').replace(/\s+/g, ' ');
const migrations = ['011_tutoring', '012_profiles_stats', '013_project_members', '017_game_leaderboards']
  .map(name => read('migrations/' + name + '.sql'));
const [tutoring, profiles, projects, games] = migrations;

function body(sql, name) {
  const start = sql.replaceAll('create or replace function', 'create function');
  const fn = start.split('create function public.' + name + '(')[1];
  assert.ok(fn, name);
  return fn.split('$$;')[0];
}

test('011: Kontaktprüfung und Merkberechtigung sind explizit auf angemeldete App-Nutzer beschränkt', () => {
  for (const fn of ['dc_has_contact_data(text)', 'tutoring_can_save(uuid)']) {
    assert.ok(tutoring.includes('revoke execute on function public.' + fn + ' from public, anon, authenticated;'));
    assert.ok(tutoring.includes('grant execute on function public.' + fn + ' to authenticated;'));
  }
  assert.ok(tutoring.includes('grant insert (entry_id, user_id) on public.tutoring_saves to authenticated;'));
  assert.ok(tutoring.includes('with check (user_id = (select auth.uid()) and public.tutoring_can_save(entry_id))'));
  assert.ok(body(tutoring, 'tutoring_can_save').includes("e.id = p_entry_id and e.status = 'active' and e.owner_id <> auth.uid()"));
});

test('011: weder Merkliste noch Anfrage öffnen geschlossene Inserate, Kontakte behalten ihre Historie', () => {
  const entries = body(tutoring, 'tutoring_list_entries');
  assert.ok(entries.includes("where (e.status = 'active' and e.school_id <> 'anka') or e.owner_id = uid order by"));
  const request = body(tutoring, 'tutoring_list_requests');
  assert.ok(request.includes('p.first_name, null::text'));
  const outgoing = request.split('union all')[1];
  for (const field of ['subject', 'kind', 'topics']) {
    assert.ok(outgoing.includes("case when e.status = 'active' then e." + field + ' end'));
  }
  assert.ok(outgoing.includes("case when e.status = 'active' and public.dc_school_visible(e.owner_id) then e.school_id end"));
  assert.ok(outgoing.includes('where r.sender_id = uid'));
  assert.ok(outgoing.includes("case when r.status = 'accepted' then e.owner_id else null end"));
  assert.ok(body(tutoring, 'tutoring_send_request').includes('on conflict (entry_id, sender_id) do nothing'));
});

test('012 und 013: Schul-ID auch in Projektlisten und im Team nur nach Freigabe', () => {
  assert.ok(body(profiles, 'get_public_profile').includes("'school_id', case when s.show_school then i.school_id end"));
  assert.ok(body(projects, 'project_get_team').includes('case when s.is_public and s.show_school then p.school_id end'));
  assert.ok(body(projects, 'list_public_memberships').includes('case when s.show_school and public.dc_school_visible(i.author_id) then i.school_id end'));
});

test('013: Freigabe in allen Teamlisten, atomare Wiederanfrage nur nach Ablehnung oder Austritt', () => {
  for (const fn of ['project_get_team', 'project_my_memberships', 'list_public_memberships']) {
    assert.ok(body(projects, fn).includes("i.status in ('collecting', 'review', 'planned')"), fn);
  }
  const join = body(projects, 'project_request_join');
  assert.match(join, /on conflict \(idea_id, user_id\) do update set [^;]+ where m.status in \('declined', 'left'\); if not found then raise exception [^;]+ 'DC022'/);
  assert.ok(join.includes('where i.id = p_idea_id for share'));
});

test('017: fehlendes Opt-in ist privat und der echte Tabellendefault wird kontrolliert', () => {
  assert.ok(body(games, 'game_my_status').includes('where o.user_id = uid), false)'));
  assert.ok(games.includes("a.attname = 'visible' and a.attnotnull"));
  assert.ok(games.includes("pg_get_expr(d.adbin, d.adrelid) = 'false'"));
  assert.ok(body(games, 'game_leaderboard').includes('o.user_id = s.user_id and o.visible'));
});

test('Metadatenprüfung umfasst alle neuen Tabellen und Funktionen und liest keine App-Tabellen', () => {
  const checks = read('tests/staging_modules_verify.sql');
  assert.doesNotMatch(checks, /\b(from|join) public\.|\b(insert into|update public|delete from|drop|alter|truncate table)\b/i);
  for (const sql of migrations) {
    for (const [, name] of sql.matchAll(/create (?:or replace )?(?:function|table if not exists) public\.(\w+)/g)) {
      assert.ok(checks.includes("'" + name + "'") || checks.includes("'" + name + '('), name);
    }
  }
});
