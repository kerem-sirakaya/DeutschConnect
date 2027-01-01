import { createHash } from 'node:crypto';
import { APPROVED_PUBLIC_HOST } from './publicEnv.mjs';
import { checkStagingEnv, isProjectPublishableKey } from './stagingEnv.mjs';

// Public web key fingerprint, verified against staging Auth. Never sent to Vite's client.
const stagingDigest = 'a145ac2cb144a058b2e250350e6de2c24f219e28f4f88be39dd3d6ebae818270';
export function assertProjectKey(mode, key) {
  const match = createHash('sha256').update(key).digest('hex') === stagingDigest;
  if ((mode === 'staging') !== match) throw Error('Publishable Key passt nicht zur Staging-Zuordnung.');
}

// A host selects the target, never the URL, an env file or a client-side value.
export function deploymentConfig(env, target) {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key, VITE_ENABLE_SIGNUP: signup } = env;
  if (env.DC_STAGING_ENV_FILE !== undefined || env.VITE_DC_TARGET !== undefined || !isProjectPublishableKey(key)) {
    throw Error('Deployment erwartet einen Publishable Key und keine manuellen Overrides.');
  }
  if (target === 'public') {
    const origin = 'https://' + APPROVED_PUBLIC_HOST;
    if ((url !== origin && url !== origin + '/') || !['true', 'false'].includes(signup)) {
      throw Error('Production benötigt die öffentliche URL und eine explizite Signup-Einstellung.');
    }
    return { mode: 'public' };
  }
  if (target !== 'staging' || signup !== 'false') throw Error('Kein eindeutiges Staging mit deaktivierter Registrierung.');
  const staging = checkStagingEnv({
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: key,
    VITE_ENABLE_SIGNUP: signup,
  });
  if (!staging.ok) throw Error(staging.problems.join(' '));
  return { mode: 'staging', staging };
}

export function providers(env) {
  const present = names => names.some(name => env[name] !== undefined);
  return [
    present(['VERCEL', 'VERCEL_ENV', 'VERCEL_TARGET_ENV']) && 'vercel',
    present(['NETLIFY', 'CONTEXT', 'NETLIFY_PREVIEW_SERVER']) && 'netlify',
    present(['CF_PAGES', 'CF_PAGES_BRANCH']) && 'pages',
  ].filter(Boolean);
}

// Dedicated parallel *staging* sites only. An accidental push to main must never publish them.
export function portableConfig(env) {
  const [provider, conflict] = providers(env);
  const branch = 'feat/connected-3-interactions';
  if (env.DC_DEPLOY_TARGET !== 'staging' || conflict || provider === 'vercel') {
    throw Error('Paralleles Deployment erfordert ein eindeutiges Staging-Ziel.');
  }
  if (provider === 'netlify' && (env.NETLIFY !== 'true' || env.NETLIFY_PREVIEW_SERVER ||
      !['deploy-preview', 'branch-deploy', 'production'].includes(env.CONTEXT) || env.BRANCH !== branch)) {
    throw Error('Netlify-Kontext oder Branch nicht freigegeben.');
  }
  if (provider === 'pages' && (env.CF_PAGES !== '1' || env.CF_PAGES_BRANCH !== branch)) {
    throw Error('Pages-Kontext oder Branch nicht freigegeben.');
  }
  if (!provider && env.DC_BUILD_BRANCH !== branch) throw Error('CI muss den freigegebenen Quellbranch bestätigen.');
  return deploymentConfig(env, 'staging');
}
