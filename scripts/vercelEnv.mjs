import { deploymentConfig, providers } from './deploymentEnv.mjs';

export function vercelBuildConfig(env) {
  const { VERCEL_ENV: target, VERCEL_TARGET_ENV: actual } = env;
  if (providers(env).length !== 1 || env.VERCEL !== '1' || !['production', 'preview'].includes(target) ||
      (actual !== undefined && actual !== target) || env.DC_DEPLOY_TARGET !== undefined || env.DC_BUILD_BRANCH !== undefined) {
    throw new Error('Vercel-Systemvariablen fehlen oder das Deployment-Ziel ist nicht eindeutig.');
  }
  return deploymentConfig(env, target === 'production' ? 'public' : 'staging');
}
