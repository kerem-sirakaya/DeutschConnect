import { liveRefresh } from '../lib/liveRefresh.js';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient.js';
import { useActivity } from './ActivityContext.jsx';
import { useAppState } from './AppStateContext.jsx';

// One channel per signed-in account. Only invalidate local queries, never render a change payload.
const Live = createContext(null);

export function LiveProvider({ installed, children }) {
  const { mode, user } = useAppState();
  const account = installed && mode === 'account' ? user.id : null;
  const activity = useActivity();
  const latest = useRef(activity);
  latest.current = activity;
  const [listeners] = useState(() => new Set());
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    setConnected(false);
    if (!account || !supabase) return;
    let active = true;
    let timer, retry, fallback;
    let channel;
    let delay = 1500;
    const pending = new Set();
    let deferred;
    function flush() {
      timer = null;
      if (!active || document.hidden) return;
      // Chat revocations cannot wait for an unrelated write to finish.
      listeners.forEach(fn => fn(pending));
      const next = liveRefresh(pending, deferred);
      pending.clear();
      if (!next) return;
      if (latest.current?.busy) {
        deferred = next;
        timer = setTimeout(flush, 500);
        return;
      }
      deferred = null;
      latest.current?.refreshLive(next);
    }
    function queue(kind = 'all') {
      if (!active) return;
      pending.add(kind);
      timer ??= setTimeout(flush, 180);
    }
    function connect() {
      if (!active || !navigator.onLine) return;
      clearTimeout(retry);
      const old = channel;
      channel = null;
      if (old) supabase.removeChannel(old);
      const current = supabase.channel('connected:' + crypto.randomUUID());
      channel = current;
      current.on('postgres_changes', {
        event: '*', schema: 'public', table: 'dc_live', filter: 'account=eq.' + account,
      }, ({ new: row }) => {
        if (active && current === channel && row?.account === account) queue(row.kind);
      }).subscribe(status => {
        if (!active || current !== channel) return;
        const live = status === 'SUBSCRIBED';
        setConnected(live);
        clearTimeout(retry);
        if (live) {
          clearInterval(fallback);
          fallback = null;
          delay = 1500;
          queue(); // close the race between the initial snapshot and the subscription
        } else {
          retry = setTimeout(connect, delay);
          delay = Math.min(delay * 2, 30000);
          fallback ??= setInterval(() => { if (navigator.onLine) queue(); }, 30000);
        }
      });
    }
    function offline() { setConnected(false); }
    function resume() { if (!document.hidden) queue(); }
    window.addEventListener('offline', offline);
    window.addEventListener('online', connect);
    document.addEventListener('visibilitychange', resume);
    connect();
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(retry);
      clearInterval(fallback);
      if (channel) supabase.removeChannel(channel);
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', connect);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [account, listeners]);

  return <Live.Provider value={{ listeners, connected }}>{children}</Live.Provider>;
}

export function useChatUpdates(onChange, enabled = true, includeReads = false) {
  const { listeners, connected } = useContext(Live);
  const latest = useRef(onChange);
  latest.current = onChange;
  useEffect(() => {
    if (!enabled) return;
    function receive(changes) {
      if (changes.has('all') || changes.has('thread') || changes.has('groups') ||
          (includeReads && changes.has('inbox'))) latest.current(changes);
    }
    listeners.add(receive);
    return () => listeners.delete(receive);
  }, [listeners, enabled, includeReads]);
  return enabled && connected;
}
