// Ergänzt die PostgreSQL-Laufzeitprüfungen. Keine externen Zugriffe.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HIDDEN_SCHOOL_IDS } from '../src/data/schools.js';

const migration = name => readFileSync(new URL('../supabase/migrations/' + name + '.sql', import.meta.url), 'utf8')
  .replace(/--[^\n]*/g, '').replace(/\s+/g, ' ');
const profiles = migration('012_profiles_stats');
const chat = migration('014_chat');
const read = migration('020_chat_read_state');
function body(sql, name) {
  const fn = sql.split('function public.' + name + '(')[1];
  assert.ok(fn, name);
  return fn.split('$$;')[0];
}

test('Ideen geben fremde IDs nicht preis und prüfen die Schule des Autors', () => {
  const list = body(profiles, 'list_visible_ideas');
  assert.match(list, /case when i.author_id = auth.uid\(\) then i.author_id end/);
  assert.match(list, /or public.dc_school_visible\(i.author_id\) then i.school_id end/);
  assert.match(profiles, /on public.ideas as restrictive for select to authenticated using \(author_id = \(select auth.uid\(\)\)\)/);
  assert.match(body(profiles, 'dc_can_support_idea'), /i.author_id <> auth.uid\(\) and i.status in \('collecting', 'review', 'planned'\)/);
  for (const id of HIDDEN_SCHOOL_IDS) {
    assert.ok(list.includes("i.school_id <> '" + id + "'"));
    assert.ok(body(migration('011_tutoring'), 'tutoring_list_entries').includes("e.school_id <> '" + id + "'"));
  }
});

test('Verzeichnis und Profildetail prüfen echte Auth-Felder, interne Helfer sind keine App-RPCs', () => {
  const verified = body(profiles, 'dc_verified_account');
  assert.match(verified, /email_confirmed_at is not null/);
  assert.match(verified, /is_anonymous is false and u.deleted_at is null/);
  assert.match(verified, /banned_until is null or u.banned_until <= now\(\)/);
  for (const name of ['dc_verified_account', 'dc_school_visible']) {
    assert.ok(profiles.includes('revoke all on function public.' + name + '(uuid) from public, anon, authenticated'));
  }
  for (const name of ['get_public_profile', 'list_public_profiles']) {
    assert.ok(body(profiles, name).includes('public.dc_verified_account(p.id)'));
    assert.match(body(profiles, name), /public.dc_verified_account\((auth.uid\(\)|uid)\)/);
  }
  const projects = migration('013_project_members');
  for (const name of ['project_my_memberships', 'list_public_memberships']) {
    assert.ok(body(projects, name).includes('public.dc_school_visible(i.author_id)'));
  }
  assert.ok(body(migration('017_game_leaderboards'), 'game_leaderboard').includes('public.dc_verified_account(s.user_id)'));
});

test('Chat-Signale enthalten weder Nachrichtentext noch Reaktionskonten', () => {
  assert.doesNotMatch(chat, /grant select on public.chat_/i);
  assert.match(chat, /grant select \(id, room_id, conversation_id\) on public.chat_messages/);
  assert.match(chat, /grant select \(signal_id\) on public.chat_reactions, public.chat_room_members/);
  assert.match(body(chat, 'chat_message_visible'), /chat_realtime_allowed\(\).*m.id = p_message/);
  assert.match(body(chat, 'chat_is_room_member'), /i.status in \('collecting', 'review', 'planned'\)/);
  assert.match(body(chat, 'chat_send_request'), /dc_verified_account\(p_recipient\)/);
});

test('Lesestatus sperrt nur eigene Tokens und protokolliert keine freien Fehlertexte', () => {
  assert.ok(body(read, 'chat_mark_read').includes('t.id = p_token and t.user_id = uid for update'));
  assert.equal(body(read, 'chat_load_messages').split('from msgs where p_before is null').length - 1, 2);
  assert.equal(body(read, 'chat_load_messages').split('from msgs left join tok on true').length - 1, 2);
  const log = body(read, 'chat_read_log_failure').split('as $$')[1];
  assert.doesNotMatch(log, /p_error|sqlerrm|raise warning [^;]*p_user/i);
  assert.ok(read.includes("pg_visible_in_snapshot('110'::xid8, '100:120:110'::pg_snapshot)"));
});
