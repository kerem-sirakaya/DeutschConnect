import { Link } from 'react-router';
import { useAppState } from '../state/AppStateContext.jsx';
import { useActivity } from '../state/ActivityContext.jsx';
import { usePublicProfiles } from '../state/useProfiles.js';
import { useTutoring } from '../state/TutoringContext.jsx';
import { useI18n } from '../i18n/LanguageContext.jsx';
import { localize } from '../i18n/localize.js';
import { futureEvent, openIdea, opportunities } from '../lib/opportunities.js';
import { savedItems } from '../lib/activity.js';
import Icon from './Icon.jsx';
import Section from './Section.jsx';

const destinations = {
  event: ['calendar', 'nav.events', '/events/'],
  idea: ['lightbulb', 'nav.ideas', '/ideas/'],
  person: ['users', 'profiles.peopleTitle', '/community/people/'],
  tutor: ['school', 'nav.tutoring', '/tutoring/'],
  game: ['gamepad', 'nav.community', '/community/'],
};

function Opportunity({ choice }) {
  const { t, language, locale } = useI18n();
  const { item, kind, reason, topic } = choice;
  const [icon, label, base] = destinations[kind];
  const title = kind === 'game' ? t(reason === 'together' ? 'games.chess.title' : 'games.title') : localize(item.title ?? item.subject ?? item.firstName, language);
  const detail = kind === 'event' ? new Date(item.start).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })
    : kind === 'tutor' ? t(`tutoring.kind.${item.kind}`) : '';
  return (
    <Link className="card opportunity" to={base + item.id}>
      <Icon name={icon} size={19} />
      <span>
        <small>{[t(label), detail].filter(Boolean).join(' · ')}</small>
        <strong>{title}</strong>
        {reason && <span className="muted small">{t(`pulse.${reason}`, { topic: topic ? t(`topics.${topic}`) : '' })}</span>}
      </span>
    </Link>
  );
}

function Grid({ choices }) {
  return (
    <div className="opportunity-grid">
      {choices.map(c => <Opportunity key={c.kind + c.item.id} choice={c} />)}
    </div>
  );
}

export function Recommendations({ compact = false }) {
  const { t, language } = useI18n();
  const { user, ideas, events, eventsLoad, ideasLoad } = useAppState();
  const { memberships, prefs, now } = useActivity();
  const directory = usePublicProfiles();
  const tutoring = useTutoring();
  const choices = opportunities({
    user, now, language, events, ideas, profiles: directory.data ?? [], entries: tutoring.entries,
    excludedIdeas: prefs.pending.map(key => key.split('|')[0]),
    memberships: memberships.refreshing ? null : memberships.data, limit: compact ? 4 : 6,
  });
  const sources = [directory, tutoring, eventsLoad, ideasLoad, memberships];
  const loading = sources.some(s => s.status === 'loading');
  return (
    <Section className="recommendations" title={t('home.forYou')} icon="sparkles"
      linkTo={user.interests.length ? '/me/interests' : undefined} linkLabel={t('me.interests')}>
      {loading && <p className="small muted" role="status">{t('common.pageLoading')}</p>}
      {!loading && sources.some(s => ['error', 'notInstalled'].includes(s.status)) &&
        <p className="small muted" role="status">{t('pulse.partial')}</p>}
      <Grid choices={choices} />
      {!user.interests.length && <Link className="text-link" to="/me/interests">{t('pulse.personalize')}</Link>}
    </Section>
  );
}

export function SaveButton({ kind, item }) {
  const { t } = useI18n();
  const { prefs, toggle, now, temporary } = useActivity();
  if (kind === 'event' ? !futureEvent(item, now) : !openIdea(item)) return null;
  const key = kind + ':' + item.id;
  const saved = prefs.saved.includes(key);
  return (
    <button className="btn btn--secondary btn--sm save-opportunity" type="button" aria-pressed={saved}
      title={t(temporary ? 'pulse.temporary' : 'pulse.device')} onClick={() => toggle('saved', key)}>
      <Icon name={saved ? 'check' : 'star'} size={16} />{t(saved ? 'pulse.saved' : 'pulse.save')}
    </button>
  );
}

export function SavedOpportunities() {
  const { t } = useI18n();
  const { events, ideas, eventsLoad, ideasLoad } = useAppState();
  const { prefs, now, temporary } = useActivity();
  const tutoring = useTutoring();
  const choices = savedItems({ events, ideas, entries: tutoring.entries, saved: prefs.saved, now });
  const sources = [eventsLoad, ideasLoad, tutoring];
  const ready = sources.every(s => s.status === 'ready');
  return (
    <Section className="saved-items" icon="star" title={t('pulse.saved') + (ready ? ' · ' + choices.length : '')}
      linkTo="/discover" linkLabel={t('nav.discover')}>
      {choices.length > 0 && <Grid choices={choices} />}
      {!ready && <p role="status">{t(sources.some(s => s.status === 'loading') ? 'common.pageLoading' : 'pulse.partial')}</p>}
      {ready && !choices.length && <p className="muted">{t('pulse.saveHint')}</p>}
      <p className="muted small">{t(temporary ? 'pulse.temporary' : 'pulse.device')}</p>
    </Section>
  );
}
