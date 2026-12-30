import { createContext, useContext, useEffect, useState } from 'react';
import { useAppState } from './AppStateContext.jsx';
import { useTutoring } from './TutoringContext.jsx';
import { useRemote } from './useRemote.js';
import { fetchMyMemberships } from '../lib/projectsApi.js';
import { projectErrorKey } from '../lib/projects.js';
import { activityFeed, activityKey, flip, preferences, projectSignals } from '../lib/activity.js';
import { useNow } from '../hooks/useNow.js';

const Activity = createContext(null);
export const useActivity = () => useContext(Activity);

export function ActivityProvider({ children }) {
  const { mode, user } = useAppState();
  if (mode !== 'account') return children;
  return <AccountActivity key={user.id}>{children}</AccountActivity>;
}

function readLocal(key) {
  try {
    return preferences(JSON.parse(localStorage.getItem(key)));
  } catch {
    return preferences();
  }
}

function AccountActivity({ children }) {
  const { user, ideas, events, eventsLoad, ideasLoad, registrationSync, ideaSync } = useAppState();
  const tutoring = useTutoring();
  const now = useNow();
  const key = activityKey(import.meta.env.VITE_DC_TARGET || import.meta.env.MODE, user.id);
  const [prefs, setPrefs] = useState(() => readLocal(key));
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    const sync = event => {
      if (event.key === key || event.key === null) setPrefs(readLocal(key));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key]);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch {
      setTemporary(true);
    }
  }, [key, prefs]);

  const memberships = useRemote(fetchMyMemberships, () => null, [user.id], projectErrorKey);
  const canLoad = memberships.status === 'ready' && ideasLoad.status === 'ready';
  const projects = useRemote(client => canLoad
    ? projectSignals(client, user.id, ideas, memberships.data, prefs.pending)
    : Promise.resolve(null), () => null,
  [user.id, canLoad, memberships.key, ideas.map(i => [i.id, i.status, i.ownOnly, i.authorId, i.title])], projectErrorKey);
  const feed = activityFeed({ events, requests: tutoring.requests, signals: projects.data?.signals ?? [], user, prefs, now });
  const statuses = [eventsLoad, ideasLoad, tutoring, memberships, projects].map(source => source.status);
  const ready = statuses.every(s => s === 'ready') && !memberships.refreshing;
  const loading = statuses.includes('loading') || memberships.refreshing;
  const busy = Object.values(registrationSync.pending).some(Boolean) || Object.values(ideaSync.pending).some(Boolean);
  const changes = JSON.stringify({
    ...(projects.data && { pending: projects.data.pending }),
    ...(eventsLoad.status === 'ready' && !busy && { schedule: feed.schedule, changed: feed.changed }),
  });
  useEffect(() => {
    const patch = JSON.parse(changes);
    setPrefs(prev => Object.keys(patch).some(k => JSON.stringify(prev[k]) !== JSON.stringify(patch[k]))
      ? { ...prev, ...patch } : prev);
  }, [changes]);

  function refresh() {
    if (busy) return;
    eventsLoad.reload();
    ideasLoad.reload();
    memberships.reload();
    tutoring.reload();
  }
  function toggle(field, id) {
    setPrefs(prev => ({ ...prev, [field]: flip(prev[field], id) }));
  }
  function markRead(items) {
    setPrefs(prev => ({ ...prev, read: [...new Set([...prev.read, ...items.map(n => n.key)])].slice(-1000) }));
  }
  return (
    <Activity.Provider value={{ prefs, toggle, markRead, temporary, feed, ready, loading, refresh, busy, memberships, now }}>
      {children}
    </Activity.Provider>
  );
}
