import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { accountMode, loadStatus, startAccountLoad, watchSession } from '../src/state/accountLoading.js';
import { fetchEventsState } from '../src/lib/eventsApi.js';
import { fetchIdeasState } from '../src/lib/ideasApi.js';

const user = { id: 'test-user' };
const profile = { first_name: 'Test' };
const offline = new Error('offline');

test('Listen und Detailseiten warten nur auf ihren eigenen Datenbereich', () => {
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  for (const [feature, pages] of Object.entries({
    events: ['EventsPage', 'EventDetailPage'],
    ideas: ['IdeasPage', 'IdeaDetailPage'],
  })) {
    for (const page of pages) {
      assert.match(app, new RegExp(`<FeatureContent feature="${feature}" page>\\s*<${page}\\s*/>`));
    }
  }
});

// Dieselben API-Funktionen wie in den Hooks. Nur der Supabase-Client ist ersetzt.
function backend() {
  const calls = [];
  const rows = {
    events: [{ id: 'e' }],
    event_registrations: [{ event_id: 'e', status: 'registered' }],
    list_visible_ideas: [{ id: 'i' }],
    idea_supports: [{ idea_id: 'i' }],
    get_idea_support_counts: [{ idea_id: 'i', supporters: 2 }],
  };
  const read = (name) => {
    calls.push(name);
    return rows[name] instanceof Error ? { error: rows[name] } : { data: rows[name] };
  };
  const client = {
    from: (name) => ({ select: () => ({ eq: () => read(name), order: () => read(name) }) }),
    rpc: read,
  };
  return { rows, calls, events: (id) => fetchEventsState(client, id), ideas: (id) => fetchIdeasState(client, id) };
}

function request(load) {
  return new Promise((resolve) => startAccountLoad(user.id, load, resolve));
}

test('Eventfehler lässt Ideen und Unterstützungen verfügbar, Retry lädt nur Events', async () => {
  const db = backend();
  db.rows.events = offline;
  const [events, ideas] = await Promise.all([request(db.events), request(db.ideas)]);
  assert.equal(loadStatus(user.id, events), 'error');
  assert.equal(loadStatus(user.id, ideas), 'ready');
  assert.deepEqual(ideas.supported, ['i']);
  assert.equal(ideas.counts.i, 2);
  assert.equal(accountMode({ user, profile }, user.id), 'account');
  db.rows.events = [{ id: 'e' }];
  db.calls.length = 0;
  const recovered = await request(db.events);
  assert.equal(loadStatus(user.id, recovered), 'ready');
  assert.equal(recovered.events[0].id, 'e');
  assert.deepEqual(db.calls, ['events', 'event_registrations']);
});

test('Ideenfehler lässt Events und Anmeldungen verfügbar', async () => {
  const db = backend();
  db.rows.list_visible_ideas = offline;
  const [events, ideas] = await Promise.all([request(db.events), request(db.ideas)]);
  assert.equal(loadStatus(user.id, ideas), 'error');
  assert.equal(loadStatus(user.id, events), 'ready');
  assert.equal(events.events[0].id, 'e');
  assert.equal(events.registrations.e, 'registered');
});

test('Langsame Ideen blockieren fertige Events nicht', async () => {
  const db = backend();
  let finish;
  let ideas = {};
  const pending = new Promise((resolve) => { finish = resolve; });
  startAccountLoad(user.id, () => pending, (value) => { ideas = value; });
  const events = await request(db.events);
  assert.equal(loadStatus(user.id, events), 'ready');
  assert.equal(loadStatus(user.id, ideas), 'loading');
  finish(await db.ideas(user.id));
  await setImmediate();
  assert.equal(loadStatus(user.id, ideas), 'ready');
});

test('Fehlendes oder fehlerhaftes Profil sperrt Mitgliederdaten bis zum erfolgreichen Retry', async () => {
  const mode = (result) => accountMode({ user, profile: result.profile, profileError: result.error }, user.id);
  assert.equal(accountMode({ user, profileLoading: true }, user.id), 'loading');
  assert.equal(mode(await request(async () => { throw offline; })), 'error');
  assert.equal(mode(await request(async () => ({ profile: null }))), 'error');
  assert.equal(mode(await request(async () => ({ profile }))), 'account');
  assert.equal(accountMode({ user: null }, null), 'guest');
});

test('Timeout beendet Laden und verspätete Antwort überschreibt den Retry nicht', async () => {
  let finish;
  const pending = new Promise((resolve) => { finish = resolve; });
  const results = [];
  await new Promise((resolve) => {
    startAccountLoad(user.id, () => pending, (value) => { results.push(value); resolve(); }, 1);
  });
  assert.equal(loadStatus(user.id, results[0]), 'error');
  results.push(await request(async () => ({ profile })));
  finish({ profile: null });
  await setImmediate();
  assert.equal(results.length, 2);
  assert.equal(results[1].profile, profile);
});

test('Beim Kontowechsel bleiben alte Daten und laufende Antworten unsichtbar', async () => {
  let finish;
  const pending = new Promise((resolve) => { finish = resolve; });
  const results = [];
  const stop = startAccountLoad(user.id, () => pending, (value) => results.push(value));
  await setImmediate();
  stop();
  finish({ profile });
  await setImmediate();
  assert.deepEqual(results, []);
  assert.equal(loadStatus('another-user', { userId: user.id, profile }), 'loading');
  assert.equal(loadStatus(null, { userId: user.id, profile }), 'idle');
});

function mockAuth(getSession) {
  return {
    getSession,
    onAuthStateChange(listener) {
      this.emit = listener;
      return { data: { subscription: { unsubscribe() {} } } };
    },
  };
}

test('Abgelehnte Sitzung und Supabase-Fehler werden nicht als Gastzugang behandelt', async () => {
  for (const getSession of [async () => { throw offline; }, async () => ({ error: offline })]) {
    const auth = mockAuth(getSession);
    const results = [];
    const stop = watchSession(auth, (session, sessionError) => results.push({ session, sessionError }));
    await setImmediate();
    auth.emit('INITIAL_SESSION', null);
    assert.deepEqual(results, [{ session: null, sessionError: offline }]);
    assert.equal(accountMode(results[0], null), 'error');
    stop();
  }
});

test('Abmeldung hat Vorrang vor verspäteter Sitzung', async () => {
  let finish;
  const auth = mockAuth(() => new Promise((resolve) => { finish = resolve; }));
  const sessions = [];
  const stop = watchSession(auth, (session) => sessions.push(session));
  await setImmediate();
  auth.emit('SIGNED_OUT', null);
  finish({ data: { session: { user } } });
  await setImmediate();
  stop();
  auth.emit('SIGNED_IN', { user });
  assert.deepEqual(sessions, [null]);
});
