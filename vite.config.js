import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { loadStagingEnv, STAGING_URL } from './scripts/stagingEnv.mjs';
import { APPROVED_PUBLIC_HOST, checkPublicBundle, loadPublicEnv } from './scripts/publicEnv.mjs';
import { assertProjectKey, portableConfig, providers } from './scripts/deploymentEnv.mjs';
import { vercelBuildConfig } from './scripts/vercelEnv.mjs';

// Hashed framework and SDK files can survive application-only deployments.
const buildOptions = {
  rollupOptions: {
    output: { manualChunks: {
      supabase: ['@supabase/supabase-js'],
      react: ['react', 'react-dom/client', 'react-router'],
    } },
  },
};

const root = fileURLToPath(new URL('.', import.meta.url));
// Ordner OHNE .env-Dateien: So lädt Vite weder .env.local (alt: Live) noch andere Dateien still dazu.
const emptyEnvDir = fileURLToPath(new URL('./scripts/no-env/', import.meta.url));
const defineEnv = (env) =>
  Object.fromEntries(Object.entries(env).map(([name, value]) => [`import.meta.env.${name}`, JSON.stringify(value)]));

/** Nach dem Bauen: freigegebener Host vorhanden, unbekanntes Ziel / STAGING-Kennzeichen / Secret nicht. */
function verifyBundle(staging = false) {
  return {
    name: 'connected-verify-bundle',
    generateBundle(_options, bundle) {
      const code = Object.values(bundle)
        .map((file) => (file.type === 'chunk' ? file.code : ''))
        .join('\n');
      if (staging) {
        if (!code.includes(STAGING_URL) || code.includes(APPROVED_PUBLIC_HOST) ||
            !code.includes('demo-pill--staging') || /sb_secret_[A-Za-z0-9]/.test(code)) {
          this.error('Staging-Bundle hat die Zielprüfung nicht bestanden.');
        }
        return;
      }
      const problems = checkPublicBundle(code);
      if (problems.length) this.error(`Öffentlicher Build abgebrochen:\n  - ${problems.join('\n  - ')}`);
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ command, mode, isPreview }) => {
  let hosted;
  if (command === 'build' && ['public', 'staging'].includes(mode)) {
    const targets = providers(process.env);
    if (targets.includes('vercel')) hosted = vercelBuildConfig(process.env);
    else if (targets.length || process.env.DC_DEPLOY_TARGET !== undefined || process.env.DC_BUILD_BRANCH !== undefined) {
      hosted = portableConfig(process.env);
    }
    if (hosted && mode !== hosted.mode) throw Error('Build-Modus widerspricht dem Hosting-Ziel.');
  }
  if (mode === 'public') {
    // ÖFFENTLICHER BUILD (npm run build bzw. build:public): nur das freigegebene Supabase-Projekt,
    // nur aus expliziten Umgebungsvariablen, auch lokal.
    const report = loadPublicEnv(root);
    if (!report.ok) {
      throw new Error(`Öffentlicher Build abgebrochen:\n  - ${report.problems.join('\n  - ')}`);
    }
    assertProjectKey('public', report.env.VITE_SUPABASE_PUBLISHABLE_KEY);
    console.info(
      `[Öffentlich] Supabase-Projekt: ${report.host} · Quelle: ${report.source}${report.hosted ? ' (gehostet)' : ''} (.env.local wird NICHT geladen)`,
    );
    return {
      plugins: [react(), verifyBundle()],
      build: buildOptions,
      envPrefix: [],
      envDir: emptyEnvDir,
      define: defineEnv(report.env),
    };
  }

  if (mode !== 'staging') {
    // „vite preview“ zeigt nur den fertigen Ordner dist/ an – lädt selbst keine Zugangsdaten.
    if (isPreview) return { plugins: [react()] };
    // Kein Build ohne geprüften Modus: „vite build“ ohne --mode würde .env.local (unbekanntes Ziel) laden.
    if (command === 'build') {
      throw new Error(
        `Build im Modus "${mode}" abgebrochen: Bitte "npm run build" (öffentlicher Build, Modus public) verwenden. ` +
          'Ein Build mit .env.local (unbekanntes Ziel) ist nicht vorgesehen.',
      );
    }
    // ENTWICKLUNG (npm run dev / npx vite): dieselben Werte und dieselbe Prüfung wie der öffentliche Build –
    // nur das freigegebene Supabase-Projekt, nie .env.local. KEIN STAGING-Kennzeichen (VITE_DC_TARGET=development);
    // die Warnung steht stattdessen hier im Terminal.
    if (mode !== 'development') {
      throw new Error(`Start im Modus "${mode}" abgebrochen: Bitte "npm run dev" oder "npm run dev:staging" verwenden.`);
    }
    const report = loadPublicEnv(root);
    if (!report.ok) {
      throw new Error(`Entwicklungsstart abgebrochen:\n  - ${report.problems.join('\n  - ')}`);
    }
    assertProjectKey('public', report.env.VITE_SUPABASE_PUBLISHABLE_KEY);
    console.info(
      `[Entwicklung] Supabase-Projekt: ${report.host} · Quelle: ${report.source} (.env.local wird NICHT geladen)\n` +
        '[Entwicklung] ACHTUNG: Das ist dieselbe Datenbank wie die öffentliche Website – Änderungen sehen echte Nutzer:innen.',
    );
    return {
      plugins: [react()],
      envPrefix: [],
      envDir: emptyEnvDir,
      define: defineEnv({ ...report.env, VITE_DC_TARGET: 'development' }),
    };
  }

  // Preview würde ein vorhandenes dist/ mit unbekanntem Ziel ausliefern.
  if (isPreview) throw new Error('Staging-Preview gesperrt. Bitte npm run dev:staging verwenden.');
  // Nur explizit ausgewählte Hosting-Ziele nutzen geprüfte Prozesswerte. Lokal bleibt die Datei Pflicht.
  // Vite würde sonst zusätzlich .env.local laden und fehlende Werte still daraus nehmen.
  // Deshalb: envDir auf einen Ordner ohne .env-Dateien und die geprüften Werte selbst einsetzen.
  const report = hosted ? hosted.staging : loadStagingEnv(root);
  if (!report.ok) {
    throw new Error(`Staging-Start abgebrochen:\n  - ${report.problems.join('\n  - ')}`);
  }
  if (command === 'build') {
    if (report.env.VITE_ENABLE_SIGNUP !== 'false') throw Error('Staging-Build mit Anmeldung neuer Konten gesperrt.');
    assertProjectKey('staging', report.env.VITE_SUPABASE_PUBLISHABLE_KEY);
  }
  console.info(`[Staging] Ziel lokal geprüft: ${report.stagingHost} (kein Verbindungstest)`);
  return {
    plugins: [react(), verifyBundle(true)],
    build: buildOptions,
    envDir: emptyEnvDir,
    envPrefix: [], // Keine weiteren VITE_* aus der Shell im Browser veröffentlichen.
    define: defineEnv(report.env),
  };
});
