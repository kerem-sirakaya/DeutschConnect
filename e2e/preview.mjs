import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { APPROVED_PUBLIC_HOST } from '../scripts/publicEnv.mjs';

export default async function startPreview(config) {
  // Wie im Routing-Test einen eigenen Build außerhalb synchronisierter Projektordner verwenden.
  const outDir = await mkdtemp(join(tmpdir(), 'connected-browser-'));
  const url = new URL(config.projects[0].use.baseURL);
  let server;
  const cleanup = async () => {
    await server?.close();
    await rm(outDir, { recursive: true, force: true, maxRetries: 3 });
  };

  try {
    process.env.VITE_SUPABASE_URL = `https://${APPROVED_PUBLIC_HOST}`;
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_TESTWERT_______________________';
    process.env.VITE_ENABLE_SIGNUP = 'true';
    await build({ mode: 'public', logLevel: 'warn', build: { outDir, emptyOutDir: false } });
    server = await preview({
      configFile: false,
      envFile: false,
      build: { outDir },
      preview: { host: url.hostname, port: Number(url.port), strictPort: true },
    });
    return cleanup;
  } catch (error) {
    await cleanup();
    throw error;
  }
}
