// Keep invalidations that arrive during an account write. A message or a read
// receipt alone must never re-fetch events, ideas, projects or tutoring.
export function liveRefresh(pending, deferred) {
  const all = pending.has('all');
  const groups = all || pending.has('groups') || deferred?.groups === true;
  const activity = all || pending.has('activity') || deferred?.activity === true;
  return groups || activity ? { groups, activity } : null;
}
