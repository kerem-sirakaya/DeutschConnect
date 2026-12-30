import { getEventRole } from './selectors.js';
import { futureEvent, openIdea } from './opportunities.js';

export function activityKey(target, userId) {
  return 'connected.activity.v1:' + target + ':' + userId;
}

// Device-local preferences only. Never hydrate a displayed title, profile or
// permission from storage. Recover from disabled or corrupt browser storage.
export function preferences(value) {
  const clean = {};
  for (const field of ['read', 'saved', 'steps', 'pending', 'schedule', 'changed']) {
    clean[field] = Array.isArray(value?.[field]) ?
      [...new Set(value[field].filter(id => typeof id === 'string' && id.length < 200))] : [];
  }
  return clean;
}

export function flip(ids, id) {
  return ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
}

export function savedItems({ events, ideas, entries, saved, now }) {
  return [
    ...events.filter(e => futureEvent(e, now) && saved.includes('event:' + e.id)).map(item => ({ kind: 'event', item })),
    ...ideas.filter(i => openIdea(i) && saved.includes('idea:' + i.id)).map(item => ({ kind: 'idea', item })),
    ...entries.filter(e => !e.ownOnly && e.isSaved && e.status === 'active').map(item => ({ kind: 'tutor', item })),
  ];
}

// 013 lists only active memberships. Disappearance is NOT a rejection.
// Ask the authorized overview only for previously observed unresolved requests.
// Owners need just timestamps, never names, school or requester IDs.
export async function projectSignals(client, userId, ideas, memberships, pending) {
  const tracked = new Map(pending.map(key => key.split('|')));
  const current = new Map(memberships.map(m => [m.ideaId, m]));
  const signals = [];
  const next = [];
  const jobs = [];
  for (const idea of ideas.filter(openIdea)) {
    const id = idea.id;
    const membership = current.get(id);
    if (idea.authorId === userId) {
      jobs.push(async () => {
        const { data, error } = await client.rpc('project_get_team', { p_idea_id: id })
          .select('requested_at').eq('status', 'requested');
        if (error) throw error;
        for (const row of data) signals.push({ kind: 'incoming', idea, at: row.requested_at });
      });
    } else if (membership?.myStatus === 'requested') {
      next.push(id + '|' + membership.requestedAt);
    } else if (membership?.myStatus === 'member') {
      signals.push({ kind: 'member', idea, at: membership.requestedAt });
    } else if (tracked.has(id)) {
      jobs.push(async () => {
        const { data, error } = await client.rpc('project_get_overview', { p_idea_id: id });
        if (error) throw error;
        if (data?.[0]?.my_status === 'declined') {
          next.push(id + '|' + tracked.get(id));
          signals.push({ kind: 'declined', idea, at: tracked.get(id) });
        }
      });
    }
  }
  for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map(run => run()));
  return { signals, pending: next.sort() };
}

export function activityFeed({ events, requests, signals, user, prefs, now, revisions }) {
  const items = new Map();
  const schedule = [];
  const changed = [];
  function add(kind, id, title, to, at, dateLabel = '', revision = '') {
    if (!Number.isFinite(Date.parse(at))) return;
    const key = [kind, id, at, revision].join('|');
    items.set(key, { key, kind, title, to, at, dateLabel, read: prefs.read.includes(key) });
  }
  for (const { kind, idea, at } of signals) {
    add(kind, idea.id, idea.title, '/ideas/' + idea.id, at, kind === 'incoming' || revisions ? '' : 'requestedOn');
  }
  for (const r of requests) {
    const incoming = r.direction === 'incoming' && r.status === 'pending';
    const reply = r.direction === 'outgoing' && ['accepted', 'declined'].includes(r.status);
    if (incoming || reply) add('tutor_' + r.status, r.id, r.entrySubject, '/tutoring?tab=contacts',
      r.respondedAt || r.createdAt, reply && !r.respondedAt ? 'requestedOn' : '');
  }
  for (const e of events) {
    const role = getEventRole(user, e);
    if (!role || e.archivedAt || e.ownOnly) continue;
    const to = '/events/' + e.id;
    if (e.status === 'cancelled') {
      add('cancelled', e.id, e.title, to, e.cancelledAt || e.start, e.cancelledAt ? '' : 'scheduled');
    } else if (futureEvent(e, now)) {
      const key = [e.id, e.start, e.status].join('|');
      schedule.push(key);
      if (revisions?.[e.id]) {
        add('updated', e.id, e.title, to, revisions[e.id]);
        continue;
      }
      const updated = !revisions && (prefs.changed.includes(key) || prefs.schedule.some(old => old.startsWith(e.id + '|') && old !== key));
      if (updated) changed.push(key);
      if (updated || (role === 'registered' && Date.parse(e.start) - now <= 7 * 86400000)) {
        add(updated ? 'updated' : 'soon', e.id, e.title, to, e.start, 'scheduled', e.status);
      }
    }
  }
  const list = [...items.values()].sort((a, b) => Number(a.read) - Number(b.read) ||
    Math.abs(Date.parse(a.at) - now) - Math.abs(Date.parse(b.at) - now) || a.key.localeCompare(b.key));
  return { list, unread: list.filter(n => !n.read).length, schedule, changed };
}
