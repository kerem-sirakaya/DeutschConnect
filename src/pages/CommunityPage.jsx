import { useActivity } from '../state/ActivityContext.jsx';
import { futureEvent } from '../lib/opportunities.js';
import { Link } from 'react-router';
import { useI18n } from '../i18n/LanguageContext.jsx';
import { localize } from '../i18n/localize.js';
import { useAppState } from '../state/AppStateContext.jsx';
import { useCommunity } from '../state/CommunityContext.jsx';
import { useChatConversations, useChatRooms } from '../state/useChat.js';
import { usePublicProfiles } from '../state/useProfiles.js';
import { communityGroups } from '../lib/communityGroups.js';
import { chatTarget, roomTitle } from '../lib/chat.js';
import { sharedTopics } from '../lib/opportunities.js';
import { ChatStateNotice } from '../components/chat/chatUi.jsx';
import ProfileStatusNotice from '../components/profiles/ProfileStatusNotice.jsx';
import Avatar from '../components/Avatar.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Section from '../components/Section.jsx';
import SectionNav from '../components/SectionNav.jsx';
import Icon from '../components/Icon.jsx';

function Row({ to, title, detail, person, unread, icon }) {
  const { t } = useI18n();
  return (
    <Link to={to} className="community-row">
      {person ? <Avatar profile={person} /> : <Icon name={icon} size={19} />}
      <span><strong>{title}</strong>{detail && <small className="muted">{detail}</small>}</span>
      {unread > 0 && <span className="badge badge--info">{t('chat.unread')} · {unread}</span>}
      <Icon name="chevronRight" size={16} />
    </Link>
  );
}

function People({ user }) {
  const { t } = useI18n();
  const directory = usePublicProfiles();
  if (directory.status !== 'ready') return <ProfileStatusNotice {...directory} />;
  const people = directory.data.filter(p => p.id !== user.id)
    .map(person => ({ person, topics: sharedTopics(user, person) }))
    .sort((a, b) => b.topics.length - a.topics.length).slice(0, 3);
  return people.length ? people.map(({ person, topics }) => (
    <Row key={person.id} person={person} title={person.firstName} to={'/community/people/' + person.id}
      detail={topics.length ? t('pulse.shared', { topic: topics.map(id => t(`topics.${id}`)).join(', ') }) : null} />
  )) : <p className="muted">{t('profiles.noPublic')}</p>;
}

function Conversations() {
  const { t } = useI18n();
  const { inbox } = useCommunity();
  const { conversations, requests } = useChatConversations();
  const pending = requests.data?.filter(r => r.direction === 'incoming' && r.status === 'pending').length;
  return (
    <>
      {pending > 0 && <Row icon="mail" to="/chat?tab=requests" title={t('chat.tabs.requests') + ' · ' + pending} />}
      {conversations.status !== 'ready' ? <ChatStateNotice result={conversations} /> :
        conversations.data.length ? conversations.data.slice(0, 3).map(c => (
          <Row key={c.id} icon="chat" title={c.otherName} to={'/chat/conversations/' + c.id}
            unread={inbox?.get(chatTarget(null, c.id))?.unreadCount} />
        )) : <p className="muted">{t('chat.noConversations')}</p>}
    </>
  );
}

function PersonalActivities() {
  const { t, language } = useI18n();
  const { memberships, now } = useActivity();
  const { user, ideas, events } = useAppState();
  const projects = memberships.data?.filter(m => m.myStatus === 'member' &&
    ideas.some(i => !i.ownOnly && i.id === m.ideaId)) ?? [];
  const registered = events.filter(e => futureEvent(e, now) && user.registrations[e.id] === 'registered');
  return (
    <>
      {projects.slice(0, 1).map(m => <Row key={m.ideaId} title={m.title} icon="folder"
        to={'/ideas/' + m.ideaId} detail={t('projects.myStatus.member')} />)}
      {registered.slice(0, 1).map(e => <Row key={e.id} title={localize(e.title, language)}
        icon="calendar" to={'/events/' + e.id} detail={t('home.myNextEvents')} />)}
    </>
  );
}

function Groups() {
  const { t, language } = useI18n();
  const { inbox } = useCommunity();
  const rooms = useChatRooms({ live: true });
  if (rooms.status !== 'ready') return <ChatStateNotice result={rooms} />;
  const groups = communityGroups(rooms.data).filter(r => r.isMember && !r.archived);
  return groups.length ? groups.slice(0, 3).map(room => (
    <Row key={room.id} icon="folder" title={roomTitle(room, t, v => localize(v, language))}
      to={'/chat/rooms/' + room.id} unread={inbox?.get(chatTarget(room.id, null))?.unreadCount}
      detail={t('chat.memberCount', { count: room.memberCount })} />
  )) : <p className="muted">{t('chat.noGroups')}</p>;
}

const games = [
  ['symbol-pairs', 'symbolPairs', 'sparkles'], ['chess', 'chess', 'users'],
  ['paper-flight', 'paperFlight', 'globe'], ['bridge-runner', 'bridgeRunner', 'star'],
];

export default function CommunityPage() {
  const { t } = useI18n();
  const { mode, user } = useAppState();
  const { status, enabled } = useCommunity();
  const guest = mode === 'guest';
  return (
    <div className="page community">
      <PageHeader title={t('community.title')} subtitle={t('community.subtitle')} />
      <SectionNav section="community" />
      {guest && <Link className="text-link" to="/login">{t('chat.loginHint')}</Link>}
      <div className="community-grid">
        <Section className="card" icon="users" title={t('profiles.peopleTitle')} linkTo="/community/people" linkLabel={t('common.showAll')}>
          <p className="muted small">{t('community.peopleText')}</p>
          {!guest && <People user={user} />}
          <Row icon="sparkles" title={t('pulse.people')} to="/community/people" />
        </Section>
        <Section className="card" icon="chat" title={t('chat.title')} linkTo="/chat" linkLabel={t('common.showAll')}>
          {enabled ? <Conversations /> : guest ? <p>{t('guest.features.chat.text')}</p> :
            status.status === 'ready' ? <p>{t('chat.errors.disabled')}</p> : <ChatStateNotice result={status} />}
          <Row icon="chat" title={t('chat.tabs.rooms')} to="/chat" />
          <Row icon="user" title={t('chat.tabs.private')} to="/chat?tab=private" />
        </Section>
        <Section className="card" icon="folder" title={t('community.groups.title')} linkTo="/community/groups" linkLabel={t('common.showAll')}>
          <p className="muted small">{t('community.groupsText')}</p>
          {enabled ? <Groups /> : !guest && <p className="muted">{t(status.status === 'loading' ? 'chat.loading' : 'pulse.groupsOff')}</p>}
          {!enabled && !guest && <PersonalActivities />}
          <Link className="text-link" to="/community/groups">{t('chat.myGroups')}</Link>
        </Section>
        <Section className="card community-games" icon="gamepad" title={t('games.title')} linkTo="/community/games" linkLabel={t('common.showAll')}>
          <div className="game-links">
            {games.map(([path, id, icon]) => (
              <Row key={id} icon={icon} title={t(`games.${id}.title`)} to={'/community/games/' + path} />
            ))}
          </div>
          <Row icon="star" title={t('games.leaderboard.viewAll')} to="/community/games#leaderboards" />
        </Section>
      </div>
    </div>
  );
}
