// Nur lokale Fixtures. Die Zieladressen sind Prüfwerte, kein Client wird gestartet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { APPROVED_PUBLIC_HOST } from '../scripts/publicEnv.mjs';
import viteConfig from '../vite.config.js';
import { checkStagingEnv, loadStagingEnv, parseEnv, STAGING_FILE, STAGING_URL } from '../scripts/stagingEnv.mjs';

const production = 'https://' + APPROVED_PUBLIC_HOST;
const key = 'sb_publishable_' + 'fake_test-'.repeat(3) + 'x';
const good = { VITE_SUPABASE_URL: STAGING_URL, VITE_SUPABASE_PUBLISHABLE_KEY: key };
const config = (url = STAGING_URL) => `VITE_SUPABASE_URL=${url}\nVITE_SUPABASE_PUBLISHABLE_KEY=${key}\n`;

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'connected-staging-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return {
    write: (file, value) => writeFileSync(join(root, file), value),
    load: (env = {}) => loadStagingEnv(root, env),
    root,
  };
}

test('Parser unterstützt Kommentare, CRLF und Anführungszeichen', () => {
  assert.deepEqual(parseEnv('# Kommentar\r\nA=1\r\nB="zwei"\nC = \'drei\'\nkaputt\n'), { A: '1', B: 'zwei', C: 'drei' });
});

test('Nur der freigegebene Staging-Endpunkt, optional mit abschließendem Slash', () => {
  assert.equal(STAGING_URL, 'https://zjwygmvzezjofoxaofhv.supabase.co');
  for (const url of [STAGING_URL, STAGING_URL + '/']) {
    const report = checkStagingEnv({ ...good, VITE_SUPABASE_URL: url });
    assert.equal(report.ok, true);
    assert.deepEqual(report.env, { ...good, VITE_DC_TARGET: 'staging', VITE_ENABLE_SIGNUP: 'false' });
  }
});

test('Öffentliches Projekt wird ausdrücklich abgelehnt, auch ohne .env.local', () => {
  const report = checkStagingEnv({ ...good, VITE_SUPABASE_URL: production });
  assert.equal(report.ok, false);
  assert.match(report.problems.join(), /Produktionsprojekt/);
  assert.equal(report.env, null);
});

test('Fremde Projekte, Tippfehler, HTTP und mehrdeutige URLs scheitern', () => {
  for (const url of [
    'https://example.supabase.co', 'https://example.org', STAGING_URL.replace('zj', 'zz'),
    STAGING_URL.replace('https:', 'http:'), STAGING_URL + '.example.org', STAGING_URL + ':443',
    STAGING_URL + '/rest/v1', STAGING_URL + '/..', STAGING_URL + '?x', STAGING_URL + '#x',
    STAGING_URL.replace('://', '://user@'), STAGING_URL + '@example.org', 'invalid',
  ]) assert.equal(checkStagingEnv({ ...good, VITE_SUPABASE_URL: url }).ok, false);
});

test('Fehlende Pflichtfelder, ungültige Optionen und zusätzliche Variablen scheitern', () => {
  for (const values of [
    {}, { VITE_SUPABASE_URL: STAGING_URL }, { VITE_SUPABASE_PUBLISHABLE_KEY: key },
    { ...good, VITE_ENABLE_SIGNUP: 'yes' }, { ...good, VITE_DC_TARGET: 'public' },
    { ...good, SUPABASE_SERVICE_ROLE_KEY: 'fake' }, { ...good, DB_PASSWORD: 'fake' },
  ]) assert.equal(checkStagingEnv(values).ok, false);
});

test('Secrets, JWTs, falsches Format und Platzhalter werden ohne Rückgabe des Keys abgelehnt', () => {
  for (const value of [
    'sb_secret_fake', 'eyJfake.eyJrole.fake', 'service_role', 'sb_publishable_...', 'sb_publishable_x',
    key + '\n', key + '!', key.replace('fake_test-', 'sb_secret_'), 'invalid',
  ]) {
    const report = checkStagingEnv({ ...good, VITE_SUPABASE_PUBLISHABLE_KEY: value });
    assert.equal(report.ok, false);
    assert.equal(JSON.stringify(report).includes(value), false);
  }
});

test('Kein Fallback auf .env, .env.local, .env.staging oder Prozessvariablen', (t) => {
  const f = fixture(t);
  for (const file of ['.env', '.env.local', '.env.staging']) f.write(file, config());
  assert.equal(f.load().ok, false);
  assert.equal(f.load(good).ok, false);
  f.write(STAGING_FILE, config());
  assert.equal(f.load().ok, true);
  assert.equal(f.load({ VITE_SUPABASE_URL: production }).ok, false);
  assert.equal(f.load({ VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_fake' }).ok, false);
});

test('Override ersetzt die Standarddatei vollständig und durchläuft dieselben Prüfungen', (t) => {
  const f = fixture(t);
  const override = { DC_STAGING_ENV_FILE: 'override.env' };
  f.write(STAGING_FILE, config());
  assert.equal(f.load(override).ok, false);
  assert.equal(f.load({ DC_STAGING_ENV_FILE: '' }).ok, false);
  f.write('override.env', config(production));
  assert.equal(f.load(override).ok, false);
  f.write('override.env', 'VITE_SUPABASE_URL=' + STAGING_URL);
  assert.equal(f.load(override).ok, false);
  f.write(STAGING_FILE, config(production));
  f.write('override.env', config() + 'VITE_ENABLE_SIGNUP=true');
  assert.equal(f.load(override).env.VITE_ENABLE_SIGNUP, 'true');
  assert.equal(f.load().ok, false);
});

test('Doppelte, unbekannte und beschädigte Einträge brechen ab', (t) => {
  const f = fixture(t);
  for (const line of ['VITE_SUPABASE_URL=' + production, 'VITE_SUPABASE_PUBLISHABLE_KEY=' + key,
    'export INVALID=test', 'kaputt', 'VITE_ENABLE_SIGNUP="false', 'DB_PASSWORD=fake']) {
    f.write(STAGING_FILE, line + '\r\n' + config());
    assert.equal(f.load().ok, false);
  }
});

test('CLI protokolliert weder Keys noch ungeprüfte Eingaben', (t) => {
  const f = fixture(t);
  const script = fileURLToPath(new URL('../scripts/stagingEnv.mjs', import.meta.url));
  for (const [value, status] of [[config(), 0], [config(production), 1], [config('https://fake-sensitive.example'), 1]]) {
    f.write('override.env', value);
    const run = spawnSync(process.execPath, [script], {
      env: { DC_STAGING_ENV_FILE: join(f.root, 'override.env') }, encoding: 'utf8',
    });
    assert.equal(run.status, status);
    assert.doesNotMatch(run.stdout + run.stderr, /sb_publishable_|fake-sensitive/);
  }
});

test('Entwicklungsstart führt keine zusätzliche Profilabfrage zur Diagnose aus', () => {
  for (const file of ['../src/main.jsx', '../src/lib/supabaseClient.js']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /checkSupabaseConnection|\.from\(['"]profiles['"]\)/);
  }
});

test('Preview darf keinen alten Build als Staging ausliefern', () => {
  assert.throws(() => viteConfig({ mode: 'staging', command: 'serve', isPreview: true }), /Staging-Preview gesperrt/);
});
