import { Recommendations } from '../components/Opportunities.jsx';
import { useState } from 'react';
import { Link } from 'react-router';
import FeatureContent from '../components/FeatureContent.jsx';
import { useI18n } from '../i18n/LanguageContext.jsx';
import { useAppState } from '../state/AppStateContext.jsx';
import EventCard from '../components/EventCard.jsx';
import IdeaCard from '../components/IdeaCard.jsx';
import SearchField from '../components/SearchField.jsx';
import Section from '../components/Section.jsx';
import { isProjectOpen } from '../lib/projects.js';
import { filterEvents, filterIdeas, getEventRole, isUpcoming } from '../lib/selectors.js';
import PageHeader from '../components/PageHeader.jsx';
import SectionNav from '../components/SectionNav.jsx';
import Icon from '../components/Icon.jsx';

/**
 * Bereich „Entdecken“ (Struktur aus der Codex-Version): Einstieg zu Events und Ideen/Projekten. Die Zahlen kommen aus denselben Daten wie die Unterseiten
 * (aus Supabase; nur für angemeldete Mitglieder).
 */
export default function DiscoverPage() {
  const { t } = useI18n();
  const { user, events, ideas, eventsLoad, ideasLoad } = useAppState();
  const [now] = useState(() => new Date());
  // Zähler wie die öffentlichen Listen: ohne ownOnly-Einträge (ausgeblendete Schule, nur eigene Inhalte)
  const [query, setQuery] = useState('');
  const searching = Boolean(query.trim());
  const limit = searching ? undefined : 2;
  const eventResults = filterEvents(events, { query }, now).filter(event => isUpcoming(event, now));
  const ideaResults = filterIdeas(ideas.filter(isProjectOpen), { query, sort: 'new' });
  const ready = eventsLoad.status === 'ready' && ideasLoad.status === 'ready';
  const shortcuts = [
    ['/community/people', 'users', 'profiles.peopleTitle'],
    ['/tutoring', 'school', 'nav.tutoring'],
    ['/community', 'network', 'nav.community'],
  ];

  const cards = [
    { to: '/events?tab=all', icon: 'calendar', title: t('nav.events'), load: eventsLoad, countLabel: t('discover.upcomingCount', { count: eventResults.length }) },
    { to: '/ideas?tab=discover', icon: 'lightbulb', title: t('nav.ideas'), load: ideasLoad, countLabel: t('discover.ideasCount', { count: ideaResults.length }) },
  ];

  return (
    <div className="page discovery">
      <PageHeader title={t('discover.title')} />
      <SectionNav section="discover" />
      <SearchField label={t('discover.search')} placeholder={t('discover.search')} value={query}
        onChange={setQuery} clearLabel={t('common.clearSearch')} />
      {!searching && (
        <div className="hub-grid">
          {cards.map((card) => (
            <Link key={card.to} to={card.to} className="hub-card">
              <span className="hub-card__icon" aria-hidden="true">
                <Icon name={card.icon} size={24} />
              </span>
              <span className="hub-card__body">
                <span className="hub-card__title">{card.title}</span>
                {card.load.status === 'ready' && <span className="hub-card__meta">{card.countLabel}</span>}
              </span>
              <Icon name="chevronRight" size={18} />
            </Link>
          ))}
        </div>
      )}
      {!searching && (
        <nav className="discovery-links" aria-label={t('discover.connect')}>
          {shortcuts.map(([to, icon, key]) => (
            <Link key={to} to={to}><Icon name={icon} size={20} />{t(key)}</Link>
          ))}
        </nav>
      )}
      {!searching && <Recommendations />}
      <div className="discovery-results">
        <FeatureContent feature="events">
          {eventResults.length > 0 && (
            <Section icon="calendar" title={t('discover.upcoming')} linkTo="/events?tab=all" linkLabel={t('common.showAll')}>
              {eventResults.slice(0, limit).map(event => (
                <EventCard key={event.id} event={event} role={getEventRole(user, event)} ownSchoolId={user.schoolId} />
              ))}
            </Section>
          )}
        </FeatureContent>
        <FeatureContent feature="ideas">
          {ideaResults.length > 0 && (
            <Section icon="lightbulb" title={t('discover.newIdeas')} linkTo="/ideas?tab=discover" linkLabel={t('common.showAll')}>
              {ideaResults.slice(0, limit).map(idea => <IdeaCard key={idea.id} idea={idea} />)}
            </Section>
          )}
        </FeatureContent>
      </div>
      {ready && !ideaResults.length && !eventResults.length && (
        <p role="status" className="muted">{t(searching ? 'discover.noResults' : 'discover.empty')}</p>
      )}
    </div>
  );
}
