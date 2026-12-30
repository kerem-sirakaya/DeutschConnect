import test from 'node:test';
import assert from 'node:assert/strict';
import { overlay, importChanges, syncPreferences } from '../src/lib/personalization.js';
import { activityFeed, preferences } from '../src/lib/activity.js';

const id = 'a0321000-a123-4000-8000-000000000001';
const saved = { bucket: 'saved', item: 'idea:' + id, enabled: true };

test('Only supported legacy keys are imported, never profile fields or display text', () => {
  const local = preferences({ saved: [saved.item, 'private data'], steps: ['skip', 'unsupported'], pending: [id] });
  assert.deepEqual(importChanges(local), [{ bucket: 'steps', item: 'skip', enabled: true }, saved]);
});

test('Pending mutations apply in order, retry safely, and preserve unrelated changes', () => {
  const snapshot = { steps: ['account'] };
  const writes = [saved, saved, { ...saved, enabled: false }, { bucket: 'read', item: 'notification', enabled: true }];
  const applied = overlay(snapshot, writes);
  assert.deepEqual(applied.saved, []);
  assert.deepEqual(applied.steps, ['account']);
  assert.deepEqual(applied.read, ['notification']);
  assert.deepEqual(overlay(applied, writes), applied);
});

test('Expected account required for reading and writing the same snapshot', async () => {
  const client = { rpc(name, args) {
    assert.equal(name, 'dc_personalization');
    assert.deepEqual(args, { p_account: id, p_changes: [saved], p_import: false });
    return { data: { account: 'different', prefs: {}, events: {}, projects: [] } };
  } };
  await assert.rejects(syncPreferences(client, id, [saved]), /Invalid account/);
  await assert.rejects(syncPreferences({ rpc: () => ({ error: { code: '42501' } }) }, id, []), { code: '42501' });
});

test('A later event revision reopens exactly one notification across devices', () => {
  const now = new Date('2027-01-02T10:00:00Z');
  const event = { id, status: 'confirmed', start: '2027-01-03T10:00:00Z' };
  const input = { now, user: { registrations: { [id]: 'registered' } }, prefs: preferences(), requests: [],
    signals: [], events: [event], revisions: { [id]: '2027-01-02T09:30:00Z' } };
  const first = activityFeed(input);
  assert.equal(first.list.length, 1);
  assert.equal(first.list[0].kind, 'updated');
  input.prefs.read.push(first.list[0].key);
  assert.equal(activityFeed(input).unread, 0);
  input.revisions[id] = now.toISOString();
  assert.equal(activityFeed(input).unread, 1);
  assert.equal(activityFeed({ ...input, events: [] }).list.length, 0);
});
