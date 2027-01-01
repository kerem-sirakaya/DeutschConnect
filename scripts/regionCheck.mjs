// Diagnostic for the ConnectED feature preview and staging only. No cookies, proxy,
// resolver overrides, redirects, passwords, user IDs, SQL or reads of application data.
import { lookup, resolve4, resolve6 } from 'node:dns/promises';
import { get } from 'node:https';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadStagingEnv, STAGING_URL } from './stagingEnv.mjs';
import { assertProjectKey } from './deploymentEnv.mjs';
import { APPROVED_PUBLIC_HOST } from './publicEnv.mjs';

const api = new URL(STAGING_URL).hostname;
const branch = 'connected-git-feat-connected-3-interactions-kerem-sirakaya.vercel.app';

export function previewHost(input) {
  // An immutable Vercel URL alone does not distinguish Preview from Production.
  if (input === undefined || input === 'https://' + branch || input === 'https://' + branch + '/') return branch;
  throw Error('Nur der feste Feature-Branch ist zugelassen.');
}

const errorCode = e => /^[A-Z0-9_]{2,60}$/.test(e?.code) ? e.code : 'FAILED';

async function network(host) {
  const result = {};
  for (const [label, run] of [['OS', () => lookup(host, { all: true })], ['A', () => resolve4(host)], ['AAAA', () => resolve6(host)]]) {
    try {
      const records = await run();
      result[label] = label === 'OS' ? [...new Set(records.map(r => r.family))] : records.length;
    } catch (e) { result[label] = errorCode(e); }
  }
  return result;
}

function request(hostname, path, { family, key, method = 'GET' } = {}) {
  if (key && hostname !== api) throw Error('Falsches Ziel');
  return new Promise(resolveResult => {
    const start = Date.now();
    const meta = { status: 0 };
    const req = get({ hostname, path, method, family, agent: false, rejectUnauthorized: true,
      headers: key ? { apikey: key } : { Accept: 'text/html,*/*' },
    }, res => {
      meta.status = res.statusCode;
      meta.ttfbMs = Date.now() - start;
      const edge = res.headers['x-vercel-id']?.split('::')[0] ?? res.headers['cf-ray']?.split('-').at(-1);
      if (/^[A-Za-z]{3}\d?$/.test(edge)) meta.edge = edge;
      if ([301,302,303,307,308].includes(meta.status)) {
        meta.redirect = /^https:\/\/vercel\.com\/sso-api(?:\/|\?)/.test(res.headers.location) ? 'SSO' : 'redirect';
      }
      const type = res.headers['content-type'] ?? '';
      const chunks = [];
      let bytes = 0;
      res.on('data', chunk => {
        bytes += chunk.length;
        if (bytes > 3_000_000) req.destroy(Error());
        else chunks.push(chunk);
      });
      res.on('error', fail);
      res.on('end', () => {
        clearTimeout(timeout);
        resolveResult({ meta, type, body: Buffer.concat(chunks).toString('utf8') });
      });
    });
    function fail(e) {
      clearTimeout(timeout);
      resolveResult({ meta: { ...meta, status: 0, error: errorCode(e) }, body: '', type: '' });
    }
    const timeout = setTimeout(() => req.destroy(Object.assign(Error(), { code: 'TIMEOUT' })), 12000);
    req.on('error', fail);
    req.on('socket', socket => socket.once('secureConnect', () => {
      const cert = socket.getPeerCertificate();
      Object.assign(meta, { family: socket.remoteFamily, tls: socket.getProtocol(), verified: socket.authorized,
        validUntil: cert.valid_to, handshakeMs: Date.now() - start });
    }));
  });
}

// No join or subscription. Only test the protocol heartbeat.
function heartbeat(key) {
  return new Promise(resolveResult => {
    const socket = new WebSocket('wss://' + api + '/realtime/v1/websocket?vsn=1.0.0&apikey=' + encodeURIComponent(key));
    function stop(status) {
      clearTimeout(timeout);
      resolveResult(status);
      socket.close();
    }
    const timeout = setTimeout(() => stop('timeout'), 12000);
    socket.onopen = () => socket.send(JSON.stringify({ topic:'phoenix', event:'heartbeat', payload:{}, ref:'1' }));
    socket.onerror = () => stop('failed');
    socket.onclose = () => { clearTimeout(timeout); resolveResult('closed'); };
    socket.onmessage = ({ data }) => {
      try {
        const response = JSON.parse(data);
        if (response.ref === '1' && response.event === 'phx_reply' && response.payload?.status === 'ok') stop('ok');
      } catch { stop('unexpected'); }
    };
  });
}

export function jsAsset(html) {
  return html.match(/<script\b[^>]*\bsrc="(\/assets\/index-[\w-]+\.js)"/)?.[1];
}

export async function inspectSite(host, read) {
  const front = {};
  const root = await read(host, '/');
  front['/'] = { ...root.meta, html: /text\/html/.test(root.type) && root.body.includes('id="root"') };
  for (const path of ['/login','/reset-password','/community','/chat']) {
    const response = await read(host, path);
    front[path] = { ...response.meta, spa: response.meta.status === 200 && /text\/html/.test(response.type) &&
      !!jsAsset(root.body) && jsAsset(response.body) === jsAsset(root.body) && response.body.includes('id="root"') };
  }
  const asset = jsAsset(root.body);
  if (root.meta.status === 200 && asset) {
    const scripts = new Set([asset, ...Array.from(root.body.matchAll(/<link\b[^>]*\bhref="(\/assets\/[\w-]+\.js)"/g), m => m[1])]);
    if (scripts.size > 20) throw Error('Unerwartete Anzahl Startdateien');
    const loaded = await Promise.all([...scripts].map(path => read(host, path)));
    const code = loaded.map(js => js.body).join('\n');
    front.js = { files: loaded.length, javascript: loaded.every(js => js.meta.status === 200 && /javascript/.test(js.type)),
      staging: code.includes(STAGING_URL), production: code.includes(APPROVED_PUBLIC_HOST), marker: code.includes('demo-pill--staging') };
  }
  return front;
}

// A disabled anonymous provider alone does not close email registration.
// Return booleans only. Never log the full Auth settings response.
export function authChecks({ meta, body }) {
  let settings;
  if (meta.status === 200) {
    try { settings = JSON.parse(body); } catch { /* An invalid response proves nothing. */ }
  }
  return {
    signupDisabled: settings?.disable_signup === true,
    anonymousDisabled: settings?.external?.anonymous_users === false,
    emailLoginEnabled: settings?.external?.email === true,
  };
}

async function main() {
  const host = previewHost(process.argv[2]);
  const report = { utc: new Date().toISOString(), host, dns: {} };
  for (const target of [host, api]) {
    const net = await network(target);
    report.dns[target] = net;
    for (const family of [4,6]) {
      if (Array.isArray(net.OS) && net.OS.includes(family)) net['IPv' + family] = (await request(target, target === api ? '/auth/v1/health' : '/', { family })).meta;
    }
  }
  report.frontend = await inspectSite(host, request);
  const local = loadStagingEnv(fileURLToPath(new URL('../', import.meta.url)));
  if (local.ok && local.env.VITE_ENABLE_SIGNUP === 'false') {
    const key = local.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    assertProjectKey('staging', key);
    const auth = await request(api, '/auth/v1/settings', { key });
    report.auth = { ...auth.meta, ...authChecks(auth) };
    report.rest = (await request(api, '/rest/v1/schools?select=id&limit=0', { key, method:'HEAD' })).meta;
    report.realtime = await heartbeat(key);
  }
  const site = report.frontend;
  const sso = Object.values(site).every(entry => entry.redirect === 'SSO');
  const ok = site['/'].status === 200 && site['/'].html && site.js?.javascript &&
    site.js.staging && !site.js.production && site.js.marker &&
    Object.values(site).filter(e => e.spa).length === 4;
  const backend = report.auth?.status === 200 && report.rest?.status === 200 && report.realtime === 'ok';
  const restricted = report.auth?.signupDisabled && report.auth.anonymousDisabled;
  report.result = { site: ok ? 'ok' : sso ? 'SSO' : 'failed', backend: !report.auth ? 'unverified' : backend ? 'ok' : 'failed',
    signupRestriction: restricted ? 'ok' : 'check-required' };
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = !backend || !restricted || !report.auth.emailLoginEnabled || (!ok && !sso) ? 1 : sso ? 2 : 0;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => { console.error('Diagnose abgebrochen. Preview-URL und Node-Version prüfen.'); process.exitCode = 1; });
}
