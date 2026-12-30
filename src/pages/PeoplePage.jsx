import SectionNav from '../components/SectionNav.jsx';
import { TOPICS } from '../data/topics.js';
import { sharedTopics } from '../lib/opportunities.js';
import { useAppState } from '../state/AppStateContext.jsx';
import { useState } from 'react';
import { Link } from 'react-router';
import { useI18n } from '../i18n/LanguageContext.jsx';
import { getSchool } from '../data/schools.js';
import { usePublicProfiles } from '../state/useProfiles.js';
import { filterDirectory } from '../lib/profiles.js';
import PageHeader from '../components/PageHeader.jsx';
import SearchField from '../components/SearchField.jsx';
import Avatar from '../components/Avatar.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Icon from '../components/Icon.jsx';
import { TopicTags } from '../components/Badges.jsx';
import ProfileStatusNotice from '../components/profiles/ProfileStatusNotice.jsx';

/** Verzeichnis der FREIWILLIG freigegebenen Profile (/community/people). */
export default function PeoplePage() {
  const { t } = useI18n();
  const { user } = useAppState();
  const [schoolId, setSchool] = useState('');
  const [topic, setTopic] = useState('');
  const [shared, setShared] = useState(false);
  const directory = usePublicProfiles();
  const [query, setQuery] = useState('');
  const profiles = directory.data ?? [];
  const describe = (p) => [getSchool(p.schoolId)?.name ?? '', ...p.interests.map((i) => t(`topics.${i}`))].join(' ');
  const schools = [...new Set(profiles.map(p => p.schoolId).filter(id => id && getSchool(id)))];
  const topics = TOPICS.filter(id => profiles.some(p => p.interests.includes(id)));
  const visible = filterDirectory(profiles, { query, schoolId }, describe)
    .filter(p => !topic || p.interests.includes(topic))
    .map(person => ({ person, common: sharedTopics(user, person) }))
    .filter(row => !shared || row.common.length)
    .sort((a, b) => b.common.length - a.common.length);
  function reset() {
    setQuery('');
    setTopic('');
    setSchool('');
    setShared(false);
  }

  return (
    <div className="page">
      <PageHeader title={t('profiles.peopleTitle')} subtitle={t('profiles.peopleSubtitle')} backTo="/community" />
      <SectionNav section="community" />

      <p className="notice notice--info">
        <Icon name="shield" size={16} />
        <span>
          {t('profiles.onlyShared')}{' '}
          <Link to="/me/sharing" className="text-link">
            {t('profiles.manageMine')}
          </Link>
        </span>
      </p>

      <ProfileStatusNotice status={directory.status} errorKey={directory.errorKey} reload={directory.reload} />

      {directory.status === 'ready' && (
        <>
          <SearchField
            label={t('profiles.searchLabel')}
            placeholder={t('profiles.searchPlaceholder')}
            value={query}
            onChange={setQuery}
            clearLabel={t('common.clearSearch')}
          />
          <div className="pulse-tools directory-filters">
            {topics.length > 0 && (
              <select aria-label={t('pulse.topicsFilter')} value={topic} onChange={event => setTopic(event.target.value)}>
                <option value="">{t('pulse.topicsFilter')}</option>
                {topics.map(id => <option key={id} value={id}>{t(`topics.${id}`)}</option>)}
              </select>
            )}
            {schools.length > 0 && (
              <select aria-label={t('pulse.schools')} value={schoolId} onChange={event => setSchool(event.target.value)}>
                <option value="">{t('pulse.schools')}</option>
                {schools.map(id => <option key={id} value={id}>{getSchool(id).name}</option>)}
              </select>
            )}
            {user.interests.length ? (
              <label><input type="checkbox" checked={shared} onChange={event => setShared(event.target.checked)} />
                {t('pulse.matches')}</label>
            ) : <Link className="text-link" to="/me/interests">{t('pulse.personalize')}</Link>}
            {(query || topic || schoolId || shared) && <button className="text-link" onClick={reset}>{t('pulse.reset')}</button>}
          </div>
          <p role="status" className="muted small">{t('pulse.results', { count: visible.length })}</p>
          {visible.length === 0 ? (
            <EmptyState icon="users" title={profiles.length ? t('profiles.noMatches') : t('profiles.noPublic')} />
          ) : (
            <ul className="people-list">
              {visible.map(({ person, common }) => {
                const school = getSchool(person.schoolId);
                return (
                  <li key={person.id}>
                    <Link to={`/community/people/${person.id}`} className="card person-card">
                      <Avatar profile={person} />
                      <span className="person-card__body">
                        <span className="person-card__name">
                          {person.firstName}
                        </span>
                        {school && <span className="muted">{school.name}</span>}
                        {common.length > 0 && (
                          <strong className="small match-reason">{t('pulse.shared', { topic: common.map(id => t(`topics.${id}`)).join(', ') })}</strong>
                        )}
                        {person.interests.length > 0 && <TopicTags topics={person.interests.slice(0, 4)} />}
                      </span>
                      <Icon name="chevronRight" size={18} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
