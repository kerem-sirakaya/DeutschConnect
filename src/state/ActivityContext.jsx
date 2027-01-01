import { usePersonalization } from './usePersonalization.js';
import { useI18n } from '../i18n/LanguageContext.jsx';
import { createContext, useContext, useEffect } from 'react';
import { useAppState } from './AppStateContext.jsx';
import { useTutoring } from './TutoringContext.jsx';
import { useRemote } from './useRemote.js';
import { fetchMyMemberships } from '../lib/projectsApi.js';
import { projectErrorKey } from '../lib/projects.js';
import { activityFeed, activityKey, projectSignals } from '../lib/activity.js';
import { useNow } from '../hooks/useNow.js';

const Activity = createContext(null);
export const useActivity = () => useContext(Activity);

export function ActivityProvider({ children }) {
  const { mode, user } = useAppState();
  if (mode !== 'account') return children;
  return <AccountActivity key={user.id}>{children}</AccountActivity>;
}

function AccountActivity({ children }) {
  const { user, ideas, events, eventsLoad, ideasLoad, registrationSync, ideaSync } = useAppState();
  const tutoring = useTutoring();
  const now = useNow();
  const key = activityKey(import.meta.env.VITE_DC_TARGET || import.meta.env.MODE, user.id);
  const sync = usePersonalization(user.id, key);
  const { prefs, setPrefs, snapshot, temporary } = sync;
  const { t } = useI18n();
  const local = sync.status === 'local';
  const memberships = useRemote(fetchMyMemberships, () => null, [user.id], projectErrorKey);
  const canLoad = local && memberships.status === 'ready' && ideasLoad.status === 'ready';
  const projects = useRemote(client => canLoad
    ? projectSignals(client, user.id, ideas, memberships.data, prefs.pending)
    : Promise.resolve(null), () => null,
  [user.id, canLoad, memberships.key, ideas.map(i => [i.id, i.status, i.ownOnly, i.authorId, i.title])], projectErrorKey);
  const byId = new Map(ideas.filter(i => !i.ownOnly).map(i => [i.id, i]));
  const signals = snapshot ? snapshot.projects.filter(row => byId.has(row.id))
    .map(row => ({ ...row, idea: byId.get(row.id) })) : projects.data?.signals ?? [];
  const feed = activityFeed({ events, requests: tutoring.requests, signals, user, prefs, now, revisions: snapshot?.events });
  const statuses = [eventsLoad, ideasLoad, tutoring, memberships, projects].map(source => source.status);
  const ready = (local || sync.status === 'ready') && statuses.every(s => s === 'ready') && !memberships.refreshing;
  const loading = ['saving', 'loading'].includes(sync.status) || statuses.includes('loading') || memberships.refreshing;
  const busy = Object.values(registrationSync.pending).some(Boolean) || Object.values(ideaSync.pending).some(Boolean);
  const changes = JSON.stringify({
    ...(projects.data && { pending: projects.data.pending }),
    ...(local && eventsLoad.status === 'ready' && !busy && { schedule: feed.schedule, changed: feed.changed }),
  });
  useEffect(() => {
    const patch = JSON.parse(changes);
    setPrefs(prev => Object.keys(patch).some(k => JSON.stringify(prev[k]) !== JSON.stringify(patch[k]))
      ? { ...prev, ...patch } : prev);
  }, [changes]);

  function refreshLive({ groups, activity }) {
    if (busy) return;
    sync.refresh();
    if (groups) {
      eventsLoad.reload();
      ideasLoad.reload();
      memberships.reload();
    }
    // Both preference and tutoring changes currently use the 'activity' signal.
    if (activity) tutoring.reload();
  }
  function refresh() { refreshLive({ groups: true, activity: true }); }
  function toggle(field, id) {
    sync.change(field, [id], !prefs[field].includes(id));
  }
  function markRead(items) {
    const ids = items.filter(item => !item.read).map(item => item.key);
    if (ids.length) sync.change('read', ids, true);
  }
  const deviceHint = temporary ? 'pulse.temporary' : local ? 'pulse.device' : 'pulse.synced';
  return (
    <Activity.Provider value={{ prefs, toggle, markRead, temporary, feed, ready, loading, refresh, refreshLive, busy, memberships,
      now, deviceHint, declined: signals.filter(s => s.kind === 'declined').map(s => s.idea.id), syncStatus: sync.status, reloadPreferences: sync.refresh }}>
      {sync.status === 'offline' && (
        <div className="notice notice--info sync-status" role="status">
          {t('pulse.offline')} <button className="btn btn--secondary btn--sm" onClick={sync.refresh}>{t('pulse.refresh')}</button>
        </div>
      )}
      {children}
    </Activity.Provider>
  );
}
