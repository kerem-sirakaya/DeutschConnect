import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assertProjectKey, portableConfig } from '../scripts/deploymentEnv.mjs';
import { vercelBuildConfig } from '../scripts/vercelEnv.mjs';
import { STAGING_URL } from '../scripts/stagingEnv.mjs';
import { APPROVED_PUBLIC_HOST } from '../scripts/publicEnv.mjs';
import { authChecks, inspectSite, previewHost } from '../scripts/regionCheck.mjs';
import { liveRefresh } from '../src/lib/liveRefresh.js';

const branch = 'feat/connected-3-interactions';
const env = {
  DC_DEPLOY_TARGET: 'staging', VITE_ENABLE_SIGNUP: 'false',
  VITE_SUPABASE_URL: STAGING_URL, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_' + 's'.repeat(31),
};
const netlify = { NETLIFY: 'true', CONTEXT: 'branch-deploy', BRANCH: branch };
const pages = { CF_PAGES: '1', CF_PAGES_BRANCH: branch };
const vercel = { VERCEL: '1', VERCEL_ENV: 'preview' };

test('Dedicated staging builds use only declared values and the feature branch', () => {
  for (const host of [netlify, pages, { DC_BUILD_BRANCH: branch }]) {
    const { mode, staging } = portableConfig({ ...env, ...host, VITE_UNRELATED: 'unused' });
    assert.equal(mode, 'staging');
    assert.equal(staging.env.VITE_UNRELATED, undefined);
    for (const name of Object.keys(env)) assert.throws(() => portableConfig({ ...env, ...host, [name]: undefined }));
    for (const patch of [
      { VITE_ENABLE_SIGNUP: 'true' }, { DC_DEPLOY_TARGET: 'public' }, { DC_STAGING_ENV_FILE: 'file' },
      { VITE_SUPABASE_URL: 'https://' + APPROVED_PUBLIC_HOST }, { VITE_SUPABASE_URL: STAGING_URL + '/wrong' },
      { VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_fake' }, vercel,
    ]) assert.throws(() => portableConfig({ ...env, ...host, ...patch }));
  }
  // Selection and key matching are separate steps. A well-formed dummy must fail the Vite pin.
  assert.throws(() => assertProjectKey('staging', env.VITE_SUPABASE_PUBLISHABLE_KEY), /Staging-Zuordnung/);
});

test('Reject ambiguous hosting contexts and main, even with a valid CI fallback', () => {
  for (const host of [{}, { DC_BUILD_BRANCH: 'main' }, { ...netlify, ...pages },
    { ...netlify, CONTEXT: 'dev' }, { ...netlify, BRANCH: 'main' }, { ...pages, CF_PAGES_BRANCH: 'main' },
    { ...pages, CF_PAGES: undefined, DC_BUILD_BRANCH: branch }]) assert.throws(() => portableConfig({ ...env, ...host }));
  for (const host of [netlify, pages]) {
    assert.throws(() => vercelBuildConfig({ ...env, ...vercel, ...host, DC_DEPLOY_TARGET: undefined }));
  }
});

test('Alternative staging providers publish a separate SPA directory', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const { hosting } = JSON.parse(read('firebase.staging.json'));
  assert.equal(hosting.public, 'dist-staging');
  assert.deepEqual(hosting.rewrites, [{ source: '**', destination: '/index.html' }]);
  assert.match(read('netlify.toml'), /npm run build:portable"\s+publish = "dist-staging"/);
  assert.match(read('netlify.toml'), /from = "\/\*"\s+to = "\/index.html"\s+status = 200/);
});

test('Auth probe distinguishes public signup, anonymous users and email login', () => {
  const settings = { disable_signup: true, external: { email: true, anonymous_users: false } };
  const probe = (patch, status = 200) => authChecks({ meta: { status }, body: JSON.stringify({ ...settings, ...patch }) });
  assert.deepEqual(probe({ extra: 'ignored' }), { signupDisabled: true, anonymousDisabled: true, emailLoginEnabled: true });
  assert.equal(probe({ disable_signup: false }).signupDisabled, false);
  assert.equal(probe({ external: { anonymous_users: true } }).anonymousDisabled, false);
  assert.equal(probe({ external: { email: false } }).emailLoginEnabled, false);
  assert.equal(probe({ external: {} }).anonymousDisabled, false);
  assert.equal(probe({}, 403).signupDisabled, false);
  assert.equal(authChecks({ meta: { status: 200 }, body: '<html>' }).signupDisabled, false);
});

test('Regional probe only accepts the branch, never follows SSO, checks links and preloads', async () => {
  const host = previewHost();
  for (const url of [STAGING_URL, 'https://' + APPROVED_PUBLIC_HOST, 'http://' + host, 'https://' + host + '?secret',
    'https://connected-123456789-kerem-sirakaya.vercel.app']) assert.throws(() => previewHost(url));
  const blocked = await inspectSite(host, async () => ({ meta: { status: 302, redirect: 'SSO' }, body: '', type: '' }));
  assert.equal(blocked.js, undefined);
  const html = '<div id="root"></div><script src="/assets/index-x.js"></script><link href="/assets/react-y.js">';
  const site = await inspectSite(host, async (hostname, path) => {
    assert.equal(hostname, host);
    const script = path.endsWith('.js');
    return { meta: { status: 200 }, type: script ? 'text/javascript' : 'text/html',
      body: script ? path.includes('react') ? APPROVED_PUBLIC_HOST : STAGING_URL + ' demo-pill--staging'
        : path === '/chat' ? 'missing' : html };
  });
  assert.equal(site['/chat'].spa, false);
  assert.equal(site['/reset-password'].spa, true);
  assert.deepEqual(site.js, { files: 2, javascript: true, staging: true, production: true, marker: true });
});

test('Realtime invalidations are selective and keep pending work through a write', () => {
  const refresh = (...kinds) => liveRefresh(new Set(kinds));
  assert.equal(refresh('thread', 'inbox'), null);
  assert.deepEqual(refresh('groups'), { groups: true, activity: false });
  assert.deepEqual(refresh('activity'), { groups: false, activity: true });
  assert.deepEqual(liveRefresh(new Set(['activity']), refresh('groups')), refresh('all'));
  assert.deepEqual(liveRefresh(new Set(), refresh('groups')), refresh('groups'));
});
