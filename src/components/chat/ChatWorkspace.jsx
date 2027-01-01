import { useState, useSyncExternalStore } from 'react';
import { Link, NavLink } from 'react-router';
import { useCommunity } from '../../state/CommunityContext.jsx';
import { useChatConversations, useChatRooms } from '../../state/useChat.js';
import { useI18n } from '../../i18n/LanguageContext.jsx';
import { localize } from '../../i18n/localize.js';
import { chatTarget, inboxPreview, roomTitle } from '../../lib/chat.js';
import { mentionsHiddenSchool } from '../../lib/schoolVisibility.js';
import { ChatStateNotice } from './chatUi.jsx';

const desktop = window.matchMedia('(min-width: 1000px)');
function subscribe(fn) {
  desktop.addEventListener('change', fn);
  return () => desktop.removeEventListener('change', fn);
}

function Directory() {
  const { t, language } = useI18n();
  const { inbox } = useCommunity();
  const rooms = useChatRooms({ live: true });
  const { conversations } = useChatConversations(true, { includeRequests: false });
  const [query, setQuery] = useState('');
  const entries = [
    ...(conversations.data ?? []).map(c => ({
      title: c.otherName, target: chatTarget(null, c.id), to: '/chat/conversations/' + c.id,
    })),
    ...(rooms.data ?? []).filter(r => r.isMember && !mentionsHiddenSchool(r.ideaTitle, r.eventTitle)).map(r => ({
      title: roomTitle(r, t, v => localize(v, language)), target: chatTarget(r.id), to: '/chat/rooms/' + r.id,
    })),
  ].filter(row => row.title.toLocaleLowerCase(language).includes(query.trim().toLocaleLowerCase(language)))
    .map(row => ({ ...row, state: inbox?.get(row.target) }))
    .sort((a, b) => (Date.parse(b.state?.lastMessageAt) || 0) - (Date.parse(a.state?.lastMessageAt) || 0));
  return (
    <nav className="card chat-directory" aria-label={t('chat.title')}>
      <Link to="/chat" className="text-link">{t('chat.title')}</Link>
      <input type="search" value={query} onChange={e => setQuery(e.target.value)}
        placeholder={t('chat.findThread')} aria-label={t('chat.findThread')} />
      <ChatStateNotice result={rooms} />
      <ChatStateNotice result={conversations} />
      {entries.map(({ title, state, target, to }) => (
        <NavLink key={target} to={to} className="chat-directory__row">
          <strong>{title}</strong>
          {state?.hasUnread && <span className="badge badge--info">{t('chat.unread')} · {state.unreadCount ?? 1}</span>}
          <small>{inboxPreview(state, t('chat.you'))?.text || t('chat.noMessagesYet')}</small>
        </NavLink>
      ))}
      {!entries.length && rooms.status === 'ready' && conversations.status === 'ready' &&
        <p className="muted">{t('chat.noConversations')}</p>}
    </nav>
  );
}

export default function ChatWorkspace({ children }) {
  const wide = useSyncExternalStore(subscribe, () => desktop.matches);
  const { t } = useI18n();
  return (
    <div className="page chat-workspace">
      {wide && <Directory />}
      <div className="chat-page stack">
        {children}
        <small className="muted">{t('chat.safety')}</small>
      </div>
    </div>
  );
}
