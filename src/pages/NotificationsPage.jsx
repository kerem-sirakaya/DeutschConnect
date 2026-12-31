import { useCommunity } from '../state/CommunityContext.jsx';
import { Link } from 'react-router';
import { useActivity } from '../state/ActivityContext.jsx';
import { useI18n } from '../i18n/LanguageContext.jsx';
import { localize } from '../i18n/localize.js';
import Icon from '../components/Icon.jsx';
import PageHeader from '../components/PageHeader.jsx';

export default function NotificationsPage() {
  const { t, language, locale } = useI18n();
  const { feed, markRead, toggle, deviceHint, ready, loading, refresh, busy } = useActivity();
  const { inbox } = useCommunity();
  const chats = [...(inbox?.values() ?? [])].filter(row => row.hasUnread)
    .sort((a,b) => Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt));
  const format = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <div className="page inbox">
      <PageHeader title={t('pulse.title')} backTo="/me" subtitle={t(deviceHint)} />
      <div className="pulse-tools">
        <button type="button" className="btn btn--secondary btn--sm" disabled={loading || busy} onClick={refresh}>
          <Icon name="refresh" size={16} />{t('pulse.refresh')}
        </button>
        <button type="button" className="btn btn--secondary btn--sm" disabled={!feed.unread} onClick={() => markRead(feed.list)}>
          <Icon name="check" size={16} />{t('pulse.all')}
        </button>
      </div>
      {!ready && <p role="status" className="muted">{t(loading ? 'common.pageLoading' : 'pulse.partial')}</p>}
      {ready && !chats.length && !feed.list.length && <p role="status" className="card muted">{t('pulse.empty')}</p>}
      <ul className="pulse-list">
        {chats.map(row => {
          const [kind, id] = row.target.split(':');
          return (
            <li className="card pulse-row" data-read="false" key={row.target}>
              <Link to={'/chat/' + kind + 's/' + id}>
                <strong>{t('chat.unread')} · {row.unreadCount ?? 1}</strong>
                <span>{t(kind === 'room' ? 'chat.roomTitle' : 'chat.privateTitle')} · {row.lastSenderName}</span>
                <time dateTime={row.lastMessageAt}>{format.format(new Date(row.lastMessageAt))}</time>
              </Link>
            </li>
          );
        })}
        {feed.list.map(n => (
          <li className="card pulse-row" data-read={n.read} key={n.key}>
            <Link to={n.to} onClick={() => markRead([n])}>
              <strong>{t(`pulse.${n.kind}`)}</strong>
              <span>{localize(n.title, language)}</span>
              <small className="muted">{n.dateLabel && t(`pulse.${n.dateLabel}`) + ' · '}
                <time dateTime={n.at}>{format.format(new Date(n.at))}</time>
              </small>
            </Link>
            <button type="button" className="text-link" onClick={() => toggle('read', n.key)}>
              {t(n.read ? 'pulse.unread' : 'pulse.read')}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
