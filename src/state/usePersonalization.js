import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient.js';
import { importChanges, overlay, syncPreferences } from '../lib/personalization.js';
import { preferences } from '../lib/activity.js';

function local(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

// Mounted under an account key. Send absolute changes in sequence, never a
// replacement snapshot. Retry an uncertain write safely even after a reload.
export function usePersonalization(account, key) {
  const [snapshot, setSnapshot] = useState(null);
  const [status, setStatus] = useState('loading');
  const [temporary, setTemporary] = useState(false);
  const [revision, retry] = useState(0);
  const [prefs, setPrefs] = useState(() => preferences(local(key, null)));
  const queue = useRef(null);
  if (!queue.current) {
    const saved = local(key + '.outbox', []);
    queue.current = Array.isArray(saved) ? saved.filter(c => c && typeof c.enabled === 'boolean') : [];
  }
  const importing = useRef(!local(key + '.imported', false));
  const refresh = useCallback(() => retry(n => n + 1), []);
  const store = useCallback((suffix, value) => {
    try { localStorage.setItem(key + suffix, JSON.stringify(value)); }
    catch { setTemporary(true); }
  }, [key]);
  useEffect(() => { store('', prefs); }, [store, prefs]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const client = { rpc: (...args) => supabase.rpc(...args).abortSignal(controller.signal) };
    const timeout = setTimeout(() => controller.abort(), 20000);
    async function run() {
      if (importing.current) {
        const legacy = importChanges(preferences(local(key, null)));
        for (let i = 0; i < legacy.length; i += 1000) {
          await syncPreferences(client, account, legacy.slice(i, i + 1000), true);
          if (!active) return;
        }
      }
      const batch = queue.current.slice(0, 1000);
      const data = await syncPreferences(client, account, batch);
      if (!active) return;
      if (importing.current) {
        store('.imported', true);
        importing.current = false;
      }
      queue.current.splice(0, batch.length);
      store('.outbox', queue.current);
      setSnapshot(data);
      setPrefs(overlay(data.prefs, queue.current));
      setStatus(queue.current.length ? 'saving' : 'ready');
      if (queue.current.length) refresh();
      if (batch.length) store('.updated', Date.now());
    }
    const timer = setTimeout(() => run().catch(error => {
      if (!active) return;
      setStatus(error.code === 'PGRST202' ? 'local' : 'offline');
    }).finally(() => clearTimeout(timeout)), queue.current.length ? 80 : 0);
    return () => { active = false; clearTimeout(timer); clearTimeout(timeout); controller.abort(); };
  }, [account, key, revision, refresh, store]);

  useEffect(() => {
    const changed = e => { if (e.key === key + '.updated') refresh(); };
    window.addEventListener('storage', changed);
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('storage', changed);
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [key, refresh]);

  function change(bucket, ids, enabled) {
    const batch = ids.map(item => ({ bucket, item, enabled }));
    setPrefs(prev => overlay(prev, batch));
    if (status === 'local') return;
    queue.current.push(...batch);
    store('.outbox', queue.current);
    setStatus('saving');
    refresh();
  }
  return { prefs, setPrefs, status, snapshot, temporary, change, refresh };
}
