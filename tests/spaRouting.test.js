import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';
import { APPROVED_PUBLIC_HOST } from '../scripts/publicEnv.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const paths = [
  'login', 'register', 'forgot-password', 'reset-password',
  'community', 'me/notifications', 'chat', 'chat/conversations/:conversationId',
  'events', 'events/:eventId', 'community/games', 'community/games/chess',
];

test('Vercel liefert die SPA auch für direkte Unterseiten aus', () => {
  const config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  assert.notEqual(config.cleanUrls, true);
  assert.deepEqual(config.rewrites.at(-1), { source: '/(.*)', destination: '/index.html' });
});

test('Die Direktlinks sind als React-Routen registriert', () => {
  const app = readFileSync(join(root, 'src/App.jsx'), 'utf8');
  for (const path of paths) {
    assert.match(app, new RegExp(`<Route\\s+path=["']${path}["']`), path);
  }
});

// Vite Preview prüft den gebauten Client. Die Vercel-Regel wird separat geprüft.
// Nur HTML und JS abrufen, keinen Browser starten und keinen App-Code ausführen.
test('Direkte HTTP-Aufrufe im Public-Build liefern index.html und ein echtes JS-Bundle', async (t) => {
  const outDir = mkdtempSync(join(tmpdir(), 'connected routes '));
  t.after(() => rmSync(outDir, { recursive: true, force: true }));
  const build = spawnSync(process.execPath, [
    'node_modules/vite/bin/vite.js', 'build', '--mode', 'public', '--outDir', outDir,
  ], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      VITE_SUPABASE_URL: `https://${APPROVED_PUBLIC_HOST}`,
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_TESTWERT_______________________',
      VITE_ENABLE_SIGNUP: 'false',
    },
  });
  assert.equal(build.status, 0, build.error?.message ?? build.stderr);

  const server = await preview({
    configFile: false, envFile: false, build: { outDir },
    preview: { host: '127.0.0.1', port: 0 },
  });
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  const index = readFileSync(join(outDir, 'index.html'), 'utf8');
  assert.match(index, /<div id="root">/);
  for (const path of ['', ...paths]) {
    const url = `${origin}/${path.replace(':eventId', 'test-event')}`;
    const response = await fetch(url, { redirect: 'error', headers: { Accept: 'text/html' } });
    assert.equal(response.status, 200, url);
    assert.match(response.headers.get('content-type'), /^text\/html/, url);
    assert.equal(await response.text(), index, url);
  }
  const script = index.match(/<script[^>]+src="(\/assets\/[^"]+\.js)"/);
  assert.ok(script, 'Absoluter Bundle-Pfad für verschachtelte URLs fehlt');
  const asset = await fetch(origin + script[1], { redirect: 'error' });
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get('content-type'), /javascript/);
  assert.ok((await asset.text()).length > 0);
});
