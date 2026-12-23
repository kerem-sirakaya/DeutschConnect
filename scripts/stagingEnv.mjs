// Rein lokale Prüfung für check:staging und Vite. Keine Anfragen und kein Fallback auf andere Dateien.
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const STAGING_FILE = '.env.staging.local';
export const STAGING_URL = 'https://zjwygmvzezjofoxaofhv.supabase.co';
const PUBLIC_HOST = 'ycyqdqmiawhzzrduxupe.supabase.co';
const allowed = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_ENABLE_SIGNUP'];

/** Einfacher .env-Parser (KEY=VALUE, # Kommentare, optionale Anführungszeichen). */
export function parseEnv(text, { strict = false } = {}) {
  const result = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (strict && eq < 1) throw new Error('Ungültige Zuweisung');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    if (strict && (!allowed.includes(key) || Object.hasOwn(result, key))) {
      throw new Error('Unbekannte oder doppelte Variable');
    }
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

export function hostOf(url) {
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    return null;
  }
}

function failure(problem) {
  return { ok: false, problems: [problem], stagingHost: null, env: null };
}

export function isProjectPublishableKey(key) {
  return typeof key === 'string' && /^sb_publishable_[A-Za-z0-9_-]{31}$/.test(key) &&
    !/service_role|sb_secret_/i.test(key);
}

export function checkStagingEnv(staging = {}) {
  if (!staging || Object.keys(staging).some((name) => !allowed.includes(name))) {
    return failure('Nur die dokumentierten Staging-Variablen sind erlaubt.');
  }
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key, VITE_ENABLE_SIGNUP: signup } = staging;
  if (hostOf(url) === PUBLIC_HOST) return failure('Das Produktionsprojekt ist für Staging gesperrt.');
  // Exakter Vergleich schließt auch Ports, Userinfo, Pfade, Query und URL-Normalisierung aus.
  if (url !== STAGING_URL && url !== STAGING_URL + '/') {
    return failure('VITE_SUPABASE_URL muss exakt die freigegebene HTTPS-Staging-URL sein.');
  }
  // Format des Projekts. Keine JWTs (auch kein service_role), Secrets oder Platzhalter.
  if (!isProjectPublishableKey(key)) {
    return failure('VITE_SUPABASE_PUBLISHABLE_KEY fehlt oder hat ein ungültiges Format.');
  }
  if (signup !== undefined && signup !== 'true' && signup !== 'false') {
    return failure('VITE_ENABLE_SIGNUP muss true oder false sein.');
  }
  return {
    ok: true,
    problems: [],
    stagingHost: hostOf(STAGING_URL),
    env: {
      VITE_SUPABASE_URL: STAGING_URL,
      VITE_SUPABASE_PUBLISHABLE_KEY: key,
      VITE_ENABLE_SIGNUP: signup ?? 'false',
      VITE_DC_TARGET: 'staging',
    },
  };
}

export function loadStagingEnv(root, environment = process.env) {
  const file = environment.DC_STAGING_ENV_FILE ?? STAGING_FILE;
  if (typeof file !== 'string' || !file.trim() || file !== file.trim() || /^[\\/]{2}/.test(file)) {
    return failure('DC_STAGING_ENV_FILE muss auf eine lokale Datei zeigen.');
  }
  if (Object.keys(environment).some((name) => /^VITE_(SUPABASE|ENABLE_SIGNUP|DC_TARGET)/i.test(name))) {
    return failure('Konflikt mit VITE-Umgebungsvariablen. Für Staging nur die gewählte Datei verwenden.');
  }
  try {
    const path = resolve(root, file);
    if (!statSync(path).isFile()) return failure('Staging erwartet eine reguläre Datei.');
    return checkStagingEnv(parseEnv(readFileSync(path, 'utf8'), { strict: true }));
  } catch {
    // Weder Dateipfade noch fehlerhafte Eingaben oder Zugangsdaten ausgeben.
    return failure('Staging-Datei fehlt, ist nicht lesbar oder enthält ungültige oder doppelte Einträge.');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = loadStagingEnv(fileURLToPath(new URL('../', import.meta.url)));
  if (report.ok) console.log(`Staging-Konfiguration lokal geprüft (${report.stagingHost}). Keine Verbindung getestet.`);
  else {
    console.error('Staging abgebrochen:', report.problems.join(' '));
    process.exitCode = 1;
  }
}
