import { preferences } from './activity.js';

export function importChanges(prefs) {
  return ['steps', 'saved', 'read'].flatMap(bucket => prefs[bucket]
    .filter(item => bucket === 'steps' ? /^(account|topics|privacy|explore|people|skip)$/.test(item)
      : bucket === 'saved' ? /^(event|idea):[0-9a-f-]{36}$/.test(item)
      : /^(incoming|member|declined|tutor_pending|tutor_accepted|tutor_declined|soon|updated|cancelled)\|[0-9a-f-]{36}\|[0-9TZ: .+|-]+(confirmed|planned)?$/.test(item))
    .map(item => ({ bucket, item, enabled: true })));
}

export function overlay(prefs, changes) {
  const result = preferences(prefs);
  for (const { bucket, item, enabled } of changes) {
    if (!['steps', 'read', 'saved'].includes(bucket) || typeof item !== 'string') continue;
    const ids = result[bucket];
    if (enabled && !ids.includes(item)) ids.push(item);
    if (!enabled) result[bucket] = ids.filter(value => value !== item);
  }
  return result;
}

export async function syncPreferences(client, account, changes, importing = false) {
  const { data, error } = await client.rpc('dc_personalization', {
    p_account: account, p_changes: changes, p_import: importing,
  });
  if (error) throw error;
  if (data?.account !== account || !data.prefs || !Array.isArray(data.projects) || !data.events) {
    throw new Error('Invalid account snapshot');
  }
  return { ...data, prefs: preferences(data.prefs) };
}
