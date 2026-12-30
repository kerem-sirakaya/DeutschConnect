import test from 'node:test';
import assert from 'node:assert/strict';
import { opportunities, sharedTopics } from '../src/lib/opportunities.js';
import { preferences, activityKey, projectSignals, activityFeed, savedItems } from '../src/lib/activity.js';

const now = new Date('2027-01-02T10:00:00Z');
const user = { id: 'a', interests: ['arts'], registrations: { e: 'registered' }, supportedIdeas: [] };
const event = { id: 'e', start: '2027-01-04T10:00:00Z', topics: ['science'], status: 'confirmed' };
const idea = { id: 'p', status: 'collecting', topics: ['arts'] };
const member = { ideaId: 'p', myStatus: 'member', requestedAt: '2027-01-01T10:00:00Z' };
const tutor = { id: 't', status: 'active', kind: 'offer', subject: 'Mathe', languages: ['de'] };
const base = { user, now, memberships: [] };
const feed = { user, now, events: [event], requests: [], signals: [], prefs: preferences() };

test('Recommendations use interests, past activity and complementary tutoring, stable after reordering', () => {
  const events = [event, { ...event, id: 'f' }, { ...event, id: 'z' }];
  const entries = [tutor, { ...tutor, id: 'q', kind: 'request', isOwn: true }];
  const choices = opportunities({ ...base, events, entries, ideas: [idea] });
  assert.deepEqual(choices.map(c => c.item.id), ['t', 'p', 'f', 'games', 'z']);
  assert.deepEqual(choices.slice(0, 3).map(c => c.reason), ['pair', 'interest', 'history']);
  assert.deepEqual(opportunities({ ...base, events: events.reverse(), entries, ideas: [idea] }), choices);
});

test('No inactive, own, joined, pending, hidden or already contacted opportunities', () => {
  const events = [event, { ...event, id: 'started', start: now.toISOString() },
    { ...event, id: 'x', ownOnly: true }, { ...event, id: 'y', status: 'cancelled' }];
  const ideas = [idea, { ...idea, id: 'own', authorId: user.id }, { ...idea, id: 'hidden', ownOnly: true },
    { ...idea, id: 'closed', status: 'rejected' }, { ...idea, id: 'pending' }];
  const entries = [{ ...tutor, myRequestStatus: 'pending' }, { ...tutor, status: 'closed' }];
  const memberships = [member, { ideaId: 'pending', myStatus: 'requested' }];
  assert.deepEqual(opportunities({ ...base, events, ideas, entries, memberships }).map(c => c.kind), ['game']);
  assert.equal(opportunities({ user, now, ideas: [idea] }).some(c => c.kind === 'idea'), false);
});

test('Directory suggestions require a disclosed shared topic and never match self', () => {
  assert.deepEqual(sharedTopics(user, user), []);
  const profiles = [user, { id: 'other', interests: [], schoolId: 'ers' }, { id: 'b', interests: ['arts'] }];
  assert.deepEqual(opportunities({ ...base, profiles }).map(c => c.item.id), ['b', 'games']);
  const incomplete = { ...user, registrations: {}, interests: [] };
  assert.deepEqual(opportunities({ ...base, user: incomplete, profiles, events: [event] }).map(c => c.reason),
    ['upcoming', 'break']);
});

test('Notifications deduplicate per request and revision, read state survives rebuilding the list', () => {
  const request = { id: 'q', status: 'accepted', direction: 'outgoing', respondedAt: now.toISOString() };
  const requests = [request, request, { ...request, direction: 'incoming' }];
  const first = activityFeed({ ...feed, requests });
  assert.equal(first.unread, 2);
  const prefs = { ...first, read: first.list.map(n => n.key) };
  assert.equal(activityFeed({ ...feed, requests, prefs }).unread, 0);
  const revised = activityFeed({ ...feed, prefs, events: [{ ...event, start: '2027-01-20T10:00:00Z' }] });
  assert.equal(revised.unread, 1);
  assert.equal(revised.list[0].kind, 'updated');
  assert.equal(activityFeed({ ...feed, prefs, events: [{ ...event, status: 'cancelled' }] }).list[0].kind, 'cancelled');
  assert.equal(activityFeed({ ...feed, user: { ...user, registrations: {} } }).unread, 0);
});

test('A disappeared membership alone never signals rejection or grants access', async () => {
  const pending = await projectSignals({}, 'a', [idea], [{ ...member, myStatus: 'requested' }], []);
  assert.equal(pending.signals.length, 0);
  for (const status of ['left', null, 'declined']) {
    const client = { rpc(name, args) {
      assert.equal(name, 'project_get_overview');
      assert.deepEqual(args, { p_idea_id: 'p' });
      return { data: status ? [{ my_status: status }] : [] };
    } };
    const result = await projectSignals(client, 'a', [idea], [], pending.pending);
    assert.deepEqual(result.signals.map(n => n.kind), status === 'declined' ? ['declined'] : []);
  }
  assert.equal((await projectSignals({}, 'a', [], [member], pending.pending)).signals.length, 0);
  assert.equal((await projectSignals({}, 'a', [idea], [member], [])).signals[0].kind, 'member');
});

test('Project owner notifications request pending timestamps only', async () => {
  const client = { rpc(name) {
    assert.equal(name, 'project_get_team');
    return { select(key) {
      assert.equal(key, 'requested_at');
      return { eq(field, value) {
        assert.deepEqual([field, value], ['status', 'requested']);
        return { data: [{ requested_at: member.requestedAt }] };
      } };
    } };
  } };
  const own = { ...idea, authorId: 'a' };
  const result = await projectSignals(client, 'a', [own], [], []);
  assert.deepEqual(result.signals, [{ kind: 'incoming', idea: own, at: member.requestedAt }]);
  assert.equal((await projectSignals({}, 'b', [own], [], [])).signals.length, 0);
});

test('Bookmarks are scoped by deployment and user, only resolvable active rows count', () => {
  assert.notEqual(activityKey('staging', 'a'), activityKey('staging', 'b'));
  assert.notEqual(activityKey('staging', 'a'), activityKey('public', 'a'));
  const { saved } = preferences({ saved: ['idea:p', 'event:e', 'idea:p', 'idea:missing', null, {}] });
  const result = savedItems({ now, saved, events: [event], ideas: [{ ...idea, ownOnly: true }],
    entries: [{ ...tutor, isSaved: true }] });
  assert.deepEqual(result.map(c => c.kind), ['event', 'tutor']);
});
