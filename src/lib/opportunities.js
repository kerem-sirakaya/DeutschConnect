import { TOPICS } from '../data/topics.js';
import { getEventRole, isUpcoming } from './selectors.js';
import { isProjectOpen } from './projects.js';
import { matchTutoring } from './tutoring.js';

export function sharedTopics(user, profile) {
  return profile.id === user.id ? [] : TOPICS.filter(id => user.interests.includes(id) && profile.interests.includes(id));
}

export const futureEvent = (event, now) => !event.ownOnly && !event.archivedAt &&
  isUpcoming(event, now) && Date.parse(event.start) > now.getTime();

export const openIdea = idea => !idea.ownOnly && isProjectOpen(idea);

// Only pass visibility-filtered data from the account hooks. History stays private
// and is never used to infer interests for a person in the directory.
export function opportunities({ user, events = [], ideas = [], memberships, excludedIdeas = [], entries = [], profiles = [],
  language, now, limit = 6 }) {
  const involved = new Set(memberships?.map(row => row.ideaId));
  const history = new Set([
    ...events.filter(e => !e.ownOnly && e.status !== 'cancelled' && getEventRole(user, e)).flatMap(e => e.topics),
    ...ideas.filter(i => openIdea(i) && (i.authorId === user.id || involved.has(i.id) ||
      user.supportedIdeas.includes(i.id))).flatMap(i => i.topics),
  ]);
  const choices = [];
  function add(kind, item, fallback, order) {
    const direct = TOPICS.filter(id => item.topics.includes(id) && user.interests.includes(id));
    const related = TOPICS.filter(id => item.topics.includes(id) && history.has(id));
    const reason = direct.length ? 'interest' : related.length ? 'history' : fallback;
    choices.push({ kind, item, reason, topic: direct[0] ?? related[0],
      score: direct.length * 5 + related.length * 2, order: order || 0 });
  }
  for (const event of events) {
    if (futureEvent(event, now) && !getEventRole(user, event)) add('event', event, 'upcoming', Date.parse(event.start));
  }
  // An unavailable membership list is not evidence that the viewer can join.
  if (memberships) for (const idea of ideas) {
    if (openIdea(idea) && idea.authorId !== user.id && !involved.has(idea.id) && !excludedIdeas.includes(idea.id)) {
      add('idea', idea, 'open', -Date.parse(idea.createdAt));
    }
  }
  const active = entries.filter(e => !e.ownOnly && e.status === 'active' && !e.myRequestStatus);
  const matches = matchTutoring(active, language);
  for (const item of active.filter(e => !e.isOwn)) {
    const match = matches.type === 'matches' && matches.entries.includes(item);
    choices.push({ kind: 'tutor', item, reason: match ? 'pair' : 'active', score: match ? 8 : 0,
      order: -Date.parse(item.createdAt) || 0 });
  }
  for (const item of profiles) {
    const common = sharedTopics(user, item);
    if (common.length) choices.push({ kind: 'person', item, reason: 'shared', topic: common[0],
      score: 4 * common.length, order: 0 });
  }
  if (user.interests.includes('social')) {
    choices.push({ kind: 'game', item: { id: 'games/chess' }, reason: 'together', score: 1, order: 0 });
  } else {
    choices.push({ kind: 'game', item: { id: 'games' }, reason: 'break', score: -1, order: 0 });
  }
  // Show different kinds before repeating a category. Tie-break by ID, never by random shuffle.
  choices.sort((a, b) => b.score - a.score || (a.kind === b.kind ? a.order - b.order : 0) ||
    a.kind.localeCompare(b.kind, 'en') || a.item.id.localeCompare(b.item.id, 'en'));
  const first = new Map();
  for (const choice of choices) if (!first.has(choice.kind)) first.set(choice.kind, choice);
  return [...first.values(), ...choices.filter(c => first.get(c.kind) !== c && c.score > 0)].slice(0, limit);
}
