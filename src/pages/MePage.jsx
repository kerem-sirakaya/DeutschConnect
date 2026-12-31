import { useCommunity } from '../state/CommunityContext.jsx';
import { Link } from 'react-router';
import FeatureContent from '../components/FeatureContent.jsx';
import { LANGUAGES, useI18n } from '../i18n/LanguageContext.jsx';
import { useAppState } from '../state/AppStateContext.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import EventCard from '../components/EventCard.jsx';
import { getEventRole, getMyEvents, getMyIdeas } from '../lib/selectors.js';
import PageHeader from '../components/PageHeader.jsx';
import Avatar from '../components/Avatar.jsx';
import Section from '../components/Section.jsx';
import ListLink from '../components/ListLink.jsx';
import { TopicTags } from '../components/Badges.jsx';
import ActivityStats from '../components/profiles/ActivityStats.jsx';
import ProfileStatusNotice from '../components/profiles/ProfileStatusNotice.jsx';
import { useMySharing, useMyStats } from '../state/useProfiles.js';
import { useActivity } from '../state/ActivityContext.jsx';
import GettingStarted from '../components/GettingStarted.jsx';
import { SavedOpportunities } from '../components/Opportunities.jsx';

export default function MePage() {
  const { t, language } = useI18n();
  const { user, ideas, events, eventsLoad, ideasLoad } = useAppState();
  const auth = useAuth();
  const { unreadThreads } = useCommunity();
  const { now, memberships, feed, ready } = useActivity();
  const activity = useMyStats();
  const sharing = useMySharing();
  const sharingLabel = sharing.data ? t(sharing.data.isPublic ? 'profiles.statePublic' : 'profiles.statePrivate') : '–';

  const myEvents = getMyEvents(user, events, now);
  const myIdeas = getMyIdeas(user, ideas);
  // Projekte: echte Mitwirkungen aus Migration 013
  const realMemberships = memberships.data ?? [];
  const languageLabel = LANGUAGES.find((l) => l.code === language).label;

  const stats = [
    { to: '/events?tab=mine', value: eventsLoad.status === 'ready' ? myEvents.upcoming.length : '–', label: t('me.stats.events') },
    { to: '/ideas?tab=mine', value: ideasLoad.status === 'ready' ? myIdeas.authored.length : '–', label: t('me.stats.ideas') },
    {
      to: '/me#projects',
      value: memberships.data ? realMemberships.filter((m) => m.myStatus === 'member').length : '–',
      label: t('me.stats.projects'),
    },
  ];

  return (
    <div className="page personal-dashboard">
      <PageHeader title={t('me.title')} />

      <section className="profile-card card" aria-label={t('me.profile')}>
        <Avatar profile={user} size="lg" />
        <div className="profile-card__text">
          <p className="profile-card__name">
            {user.firstName} {user.lastName}
          </p>
          <p className="muted">
            {/* Schulname fehlt bei ausgeblendeter Schule → kein loses „·“ */}
            {[user.school?.name, t('profile.grade', { grade: user.grade })].filter(Boolean).join(' · ')}
          </p>
          <div className="profile-labels">
            <span className="badge badge--info">{t('profile.realAccount')}</span>
            {sharing.data && <span className="badge">{sharingLabel}</span>}
          </div>
        </div>
        <Link to="/me/settings" className="btn btn--secondary btn--sm profile-card__switch">
          {t('settings.title')}
        </Link>
      </section>

      <ul className="stats">
        {stats.map((stat) => (
          <li key={stat.to}>
            <Link to={stat.to} className="stat">
              <span className="stat__value">{stat.value}</span>
              <span className="stat__label">{stat.label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <GettingStarted />
      <Link to="/me/notifications" className="card inbox-summary">
        {ready ? t('pulse.count', { count: feed.unread + unreadThreads }) : t('pulse.title')}
      </Link>
      <div className="personal-dashboard__agenda">
        <FeatureContent feature="events">
          <Section title={t('home.myNextEvents')} icon="calendar" linkTo="/events?tab=mine" linkLabel={t('common.showAll')}>
            {myEvents.upcoming.length ? myEvents.upcoming.slice(0, 2).map(event => (
              <EventCard key={event.id} event={event} role={getEventRole(user, event)} ownSchoolId={user.schoolId} />
            )) : (
              <Link to="/events?tab=all" className="text-link">{t('quick.discover')}</Link>
            )}
          </Section>
        </FeatureContent>
        <div id="projects">
          <Section title={t('me.myProjects')} icon="folder" linkTo="/ideas?tab=discover" linkLabel={t('nav.discover')}>
            {memberships.status === 'loading' && <p role="status">{t('projects.loading')}</p>}
            {memberships.status === 'ready' && realMemberships.length === 0 && (
              <p className="muted">{t('projects.noMemberships')}</p>
            )}
            {memberships.status === 'notInstalled' && <p className="muted">{t('projects.errors.notInstalled')}</p>}
            {memberships.status === 'error' && <p className="muted">{t(memberships.errorKey)}</p>}
            {realMemberships.length > 0 && (
              <ul className="list-group">
                {realMemberships.map((m) => (
                  <ListLink
                    key={m.ideaId}
                    to={`/ideas/${m.ideaId}`}
                    icon="folder"
                    title={m.title}
                    subtitle={m.memberCount != null ? t('projects.memberCount', { count: m.memberCount }) : undefined}
                    trailing={<span className={m.myStatus === 'member' ? 'badge badge--success' : 'badge badge--neutral'}>{t(`projects.myStatus.${m.myStatus}`)}</span>}
                  />
                ))}
              </ul>
            )}
          </Section>
        </div>
      </div>
      <FeatureContent feature="ideas" />
      <SavedOpportunities />

      <Section className="personal-dashboard__activity" title={t('profiles.myActivity')} icon="star">
        <ProfileStatusNotice status={activity.status} errorKey={activity.errorKey} reload={activity.reload} />
        {activity.data && <ActivityStats stats={activity.data} />}
        {activity.data && <p className="muted small">{t('profiles.statsPrivateHint')}</p>}
      </Section>

      <Section title={t('me.interests')} icon="sparkles" linkTo="/me/interests" linkLabel={t('me.edit')}>
        {user.interests.length > 0 ? (
          <TopicTags topics={user.interests} highlight={user.interests} />
        ) : (
          <Link className="text-link" to="/me/interests">{t('me.interestPrompt')}</Link>
        )}
      </Section>

      <Section className="personal-dashboard__links" title={t('me.settingsSection')} icon="sliders">
        <ul className="list-group">
          {auth.isConfigured && (
            <ListLink
              to={auth.user ? '/me/settings' : '/login'}
              icon="user"
              title={t('auth.meRow')}
              trailing={auth.user ? t('auth.meRowSignedIn') : t('auth.toLogin')}
            />
          )}
          <ListLink
            to="/me/sharing"
            icon="shield"
            title={t('profiles.sharingTitle')}
            subtitle={t('profiles.sharingRowHint')}
            trailing={sharingLabel}
          />
          <ListLink to="/me/interests" icon="sparkles" title={t('me.rows.interests')} subtitle={t('me.rows.interestsHint')} />
          <ListLink to="/me/settings" icon="globe" title={t('me.rows.language')} trailing={languageLabel} />
          <ListLink to="/help" icon="help" title={t('nav.help')} />
          <ListLink to="/about" icon="info" title={t('me.rows.about')} />
        </ul>
      </Section>

    </div>
  );
}
