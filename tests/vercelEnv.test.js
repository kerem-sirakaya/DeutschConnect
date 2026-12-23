import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { vercelBuildConfig } from '../scripts/vercelEnv.mjs';
import { STAGING_URL } from '../scripts/stagingEnv.mjs';
import { APPROVED_PUBLIC_HOST } from '../scripts/publicEnv.mjs';

const preview = {
  VERCEL: '1', VERCEL_ENV: 'preview', VITE_ENABLE_SIGNUP: 'false',
  VITE_SUPABASE_URL: STAGING_URL, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_' + 's'.repeat(31),
};
const production = {
  ...preview, VERCEL_ENV: 'production', VITE_ENABLE_SIGNUP: 'true',
  VITE_SUPABASE_URL: 'https://' + APPROVED_PUBLIC_HOST, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_' + 'p'.repeat(31),
};

test('Vercel wählt den expliziten Build-Befehl und das passende Ziel', () => {
  const json = (file) => JSON.parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));
  assert.equal(json('vercel.json').buildCommand, 'npm run build:vercel');
  assert.equal(json('package.json').scripts['build:vercel'], 'node scripts/buildVercel.mjs');
  for (const signup of ['true', 'false']) {
    assert.equal(vercelBuildConfig({ ...production, VITE_ENABLE_SIGNUP: signup }).mode, 'public');
  }
  const result = vercelBuildConfig({ ...preview, VITE_OTHER: 'ignored', VERCEL_TARGET_ENV: 'preview' });
  assert.equal(result.mode, 'staging');
  assert.equal(result.staging.env.VITE_DC_TARGET, 'staging');
  assert.equal(result.staging.env.VITE_ENABLE_SIGNUP, 'false');
  assert.equal(result.staging.env.VITE_SUPABASE_PUBLISHABLE_KEY, preview.VITE_SUPABASE_PUBLISHABLE_KEY);
  assert.equal(result.staging.env.VITE_OTHER, undefined);
});

test('Keine fehlenden, unbekannten oder widersprüchlichen Vercel-Ziele', () => {
  for (const patch of [
    { VERCEL: undefined }, { VERCEL_ENV: undefined }, { VERCEL_ENV: '' }, { VERCEL_ENV: 'development' },
    { VERCEL_ENV: 'custom' }, { VERCEL_TARGET_ENV: 'production' }, { VITE_DC_TARGET: 'public' },
    { DC_STAGING_ENV_FILE: '.env.local' }, { VITE_ENABLE_SIGNUP: 'true' },
  ]) assert.throws(() => vercelBuildConfig({ ...preview, ...patch }));
});

for (const env of [preview, production]) {
  test(env.VERCEL_ENV + ': kein Rückgriff auf das andere Projekt, lokale Dateien oder unsichere Keys', () => {
    const other = env === preview ? production : preview;
    for (const url of [undefined, other.VITE_SUPABASE_URL, 'https://other.supabase.co',
      env.VITE_SUPABASE_URL.replace('https:', 'http:'), env.VITE_SUPABASE_URL + '/wrong']) {
      assert.throws(() => vercelBuildConfig({ ...env, VITE_SUPABASE_URL: url }));
    }
    for (const key of [undefined, '', 'sb_secret_fake', 'eyJfake.role.fake', 'sb_publishable_short',
      'sb_publishable_service_role' + 'x'.repeat(19)]) {
      assert.throws(() => vercelBuildConfig({ ...env, VITE_SUPABASE_PUBLISHABLE_KEY: key }));
    }
    for (const signup of [undefined, '', 'FALSE']) {
      assert.throws(() => vercelBuildConfig({ ...env, VITE_ENABLE_SIGNUP: signup }));
    }
  });
}
