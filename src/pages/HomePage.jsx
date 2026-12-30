import { useState } from 'react';
import { Link } from 'react-router';
import FeatureContent from '../components/FeatureContent.jsx';
import { useI18n } from '../i18n/LanguageContext.jsx';
import { localize } from '../i18n/localize.js';
import { useAppState } from '../state/AppStateContext.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';
import {
  filterEvents,
  getEventRecommendations,
  getEventRole,
  getMyEvents,
  getMyIdeas,
  getUpdates,
} from '../lib/selectors.js';
import { describeMatch } from '../lib/reasons.js';
import Section from '../components/Section.jsx';
import EventCard from '../components/EventCard.jsx';
import { formatDateLong } from '../lib/format.js';
import Avatar from '../components/Avatar.jsx';
import QuickActions from '../components/QuickActions.jsx';
import UpdatesList from '../components/UpdatesList.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Icon from '../components/Icon.jsx';
import { StatusBadge } from '../components/Badges.jsx';
import TutoringStatusNotice from '../components/tutoring/TutoringStatusNotice.jsx';
import TutoringCard from '../components/tutoring/TutoringCard.jsx';
import { useTutoring } from '../state/TutoringContext.jsx';
import { countOpenIncoming, matchTutoring } from '../lib/tutoring.js';
import { greetingMessage } from '../lib/greeting.js';
import { useNow } from '../hooks/useNow.js';
import { useAuth } from '../auth/AuthContext.jsx';

/**
 * Startseite. Gäste: Begrüßung mit Anmelden/Registrieren (keine erfundenen Inhalte).
 * Mitglieder: persönliches Dashboard – eigene Events, Empfehlungen (Interessen + Schule), Projekte/Ideen, Hinweise.
 * Zwei getrennte Komponenten, damit die Reihenfolge der React-Hooks beim An-/Abmelden stabil bleibt.
 */
export default function HomePage() {
  const { mode } = useAppState();
  return mode === 'guest' ? <GuestHome /> : <MemberHome />;
}

/** Öffentliche Startseite für Gäste: was Connect/ED ist, Anmelden/Registrieren, frei zugängliche Bereiche. */
function GuestHome() {
  const { t } = useI18n();
  const auth = useAuth();
  usePageTitle(t('nav.home'));
  const features = [
    { icon: 'calendar', key: 'events' },
    { icon: 'lightbulb', key: 'ideas' },
    { icon: 'school', key: 'tutoring' },
    { icon: 'chat', key: 'chat' },
  ];
  return (
    <div className="page home">
      <section className="dashboard-welcome" aria-labelledby="welcome-title">
        <div>
          <h1 id="welcome-title" tabIndex={-1}>
            {t('guest.welcomeTitle')}
          </h1>
          <p>{t('guest.welcomeText')}</p>
          <div className="guest-welcome__actions">
            <Link to="/login" className="btn btn--primary">
              <Icon name="user" size={18} />
              {t('auth.toLogin')}
            </Link>
            {auth.isSignupEnabled && (
              <Link to="/register" className="btn btn--secondary">
                {t('auth.toRegister')}
              </Link>
            )}
          </div>
        </div>
        <span className="dashboard-welcome__icon" aria-hidden="true">
          <Icon name="network" size={36} />
        </span>
      </section>

      <Section title={t('guest.featuresTitle')} icon="sparkles">
        <ul className="guest-features">
          {features.map((feature) => (
            <li key={feature.key} className="card guest-feature">
              <Icon name={feature.icon} size={22} />
              <div>
                <p className="guest-feature__title">{t(`guest.features.${feature.key}.title`)}</p>
                <p className="muted">{t(`guest.features.${feature.key}.text`)}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="muted small">{t('guest.membersOnlyHint')}</p>
      </Section>

      <Section title={t('guest.openTitle')} icon="globe">
        <div className="guest-open">
          <Link to="/community/games" className="btn btn--secondary btn--sm">
            <Icon name="gamepad" size={16} />
            {t('games.title')}
          </Link>
          <Link to="/about" className="btn btn--secondary btn--sm">
            <Icon name="info" size={16} />
            {t('nav.about')}
          </Link>
          <Link to="/help" className="btn btn--secondary btn--sm">
            <Icon name="help" size={16} />
            {t('nav.help')}
          </Link>
        </div>
      </Section>
    </div>
  );
}

function MemberHome() {
  const { t, language } = useI18n();
  const { user, ideas, events } = useAppState();
  const [now] = useState(() => new Date());
  usePageTitle(t('nav.home'));

  const myEvents = getMyEvents(user, events, now).upcoming;
  const recommendations = getEventRecommendations(user, events, now);
  const suggestions = recommendations.length
    ? recommendations.slice(0, 3)
    : filterEvents(events, {}, now)
        .filter(event => !getEventRole(user, event) && event.status !== 'cancelled')
        .slice(0, 3).map(event => ({ event }));
  const updates = getUpdates(user, { events, ideas }, now);
  const myIdeas = getMyIdeas(user, ideas).authored;
  const tutoring = useTutoring();
  const tutoringSuggestions = matchTutoring(tutoring.entries, language);
  const openTutoringRequests = countOpenIncoming(tutoring.requests);

  return (
    <div className="page home member-home">
      <section className="dashboard-welcome" aria-labelledby="welcome-title">
        <div>
          <DashboardGreeting firstName={user.firstName} />
          <p>{[user.school?.name, user.grade ? t('profile.grade', { grade: user.grade }) : ''].filter(Boolean).join(' · ')}</p>
        </div>
        <Link to="/me" aria-label={t('me.title')} className="welcome-avatar">
          <Avatar profile={user} size="lg" />
        </Link>
      </section>

      <QuickActions />

      {updates.length > 0 && (
        <Section title={t('home.updates')} icon="bell">
          <UpdatesList updates={updates.slice(0, 3)} />
        </Section>
      )}

      <div className="home__grid">
        <FeatureContent feature="events">
          {myEvents.length > 0 && (
            <Section title={t('home.myNextEvents')} icon="calendar" linkTo="/events?tab=mine" linkLabel={t('common.showAll')}>
              <div className="card-list">
                {myEvents.slice(0, 3).map(event => (
                  <EventCard key={event.id} event={event} role={getEventRole(user, event)} ownSchoolId={user.schoolId} />
                ))}
              </div>
            </Section>
          )}
          {suggestions.length > 0 && (
            <Section title={t(recommendations.length ? 'home.forYou' : 'discover.upcoming')} icon={recommendations.length ? 'sparkles' : 'calendar'}
              linkTo={recommendations.length ? '/events?tab=foryou' : '/events?tab=all'} linkLabel={t('common.showAll')}>
              <div className="card-list">
                {suggestions.map(rec => (
                  <EventCard key={rec.event.id} event={rec.event} ownSchoolId={user.schoolId}
                    reason={recommendations.length ? describeMatch(rec, t) : undefined} />
                ))}
              </div>
            </Section>
          )}
          {!suggestions.length && !myEvents.length && (
            <EmptyState icon="calendar" title={t('home.noEventsTitle')}
              action={<Link className="text-link" to="/events?tab=all">{t('quick.discover')}</Link>} />
          )}
        </FeatureContent>

        <Section
          title={t(tutoringSuggestions.type === 'matches' ? 'home.tutoringMatches' : 'home.tutoringDiscover')}
          icon="school"
          linkTo={openTutoringRequests > 0 ? '/tutoring?tab=contacts' : '/tutoring'}
          linkLabel={
            openTutoringRequests > 0 ? t('home.tutoringOpenRequests', { count: openTutoringRequests }) : t('common.showAll')
          }
        >
          {tutoring.status !== 'ready' ? (
            <TutoringStatusNotice />
          ) : tutoringSuggestions.entries.length > 0 ? (
            <div className="card-list">
              {tutoringSuggestions.entries.slice(0, 2).map((entry) => (
                <TutoringCard key={entry.id} entry={entry} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon="lightbulb"
              title={t('home.noTutoring')}
              action={
                <Link to="/tutoring" className="btn btn--secondary btn--sm">
                  {t('nav.tutoring')}
                </Link>
              }
            />
          )}
        </Section>

        <Section title={t('home.myProjectsIdeas')} icon="folder" linkTo="/ideas?tab=mine" linkLabel={t('common.showAll')}>
          <FeatureContent feature="ideas">
            {myIdeas.length === 0 && (
              <EmptyState
                icon="lightbulb"
                title={t('home.noProjectsIdeas')}
                action={
                  <Link to="/ideas/new" className="btn btn--secondary btn--sm">
                    {t('quick.newIdea')}
                  </Link>
                }
              />
            )}

            {myIdeas.length > 0 && (
              <ul className="compact-list">
                {myIdeas.slice(0, 3).map((idea) => (
                  <li key={idea.id}>
                    <Link to={`/ideas/${idea.id}`} className="compact-row">
                      <Icon name="lightbulb" size={18} />
                      <span className="compact-row__title">{localize(idea.title, language)}</span>
                      <StatusBadge type="idea" status={idea.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </FeatureContent>
        </Section>
      </div>
    </div>
  );
}

/**
 * „Guten Morgen, Ada!“ – nach lokaler Uhrzeit, mit dem Vornamen aus dem Profil (Konto).
 * Eigene kleine Komponente: nur sie wird jede Minute neu gezeichnet, nicht das ganze Dashboard.
 */
function DashboardGreeting({ firstName }) {
  const { t, locale } = useI18n();
  const now = useNow();
  const { key, values } = greetingMessage(firstName, now);
  return (
    <>
      <p className="dashboard-welcome__school">{formatDateLong(now, locale)}</p>
      <h1 id="welcome-title" tabIndex={-1}>{t(key, values)}</h1>
    </>
  );
}
