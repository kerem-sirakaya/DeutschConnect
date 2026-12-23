import { APPROVED_PUBLIC_HOST } from './publicEnv.mjs';
import { checkStagingEnv, isProjectPublishableKey } from './stagingEnv.mjs';

// Nur Build-Variablen. Keine Projektdateien oder vom Client gesetzten Zielkennzeichen.
export function vercelBuildConfig(env) {
  const { VERCEL_ENV: target, VERCEL_TARGET_ENV: actual, VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: key, VITE_ENABLE_SIGNUP: signup } = env;
  if (env.VERCEL !== '1' || !['production', 'preview'].includes(target) ||
      (actual !== undefined && actual !== target)) {
    throw new Error('Vercel-Systemvariablen fehlen oder das Deployment-Ziel ist nicht eindeutig.');
  }
  if (env.DC_STAGING_ENV_FILE !== undefined || env.VITE_DC_TARGET !== undefined ||
      !isProjectPublishableKey(key)) {
    throw new Error('Vercel erwartet einen Publishable Key und keine manuellen Ziel-Overrides.');
  }
  if (target === 'production') {
    const origin = 'https://' + APPROVED_PUBLIC_HOST;
    if ((url !== origin && url !== origin + '/') || !['true', 'false'].includes(signup)) {
      throw new Error('Production benötigt die öffentliche URL und eine explizite Signup-Einstellung.');
    }
    return { mode: 'public' };
  }

  if (signup !== 'false') throw new Error('Preview erfordert VITE_ENABLE_SIGNUP=false.');
  const staging = checkStagingEnv({
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: key,
    VITE_ENABLE_SIGNUP: signup,
  });
  if (!staging.ok) throw new Error(staging.problems.join(' '));
  return { mode: 'staging', staging };
}
