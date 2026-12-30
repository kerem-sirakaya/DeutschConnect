import { useActiveTrack } from '../../hooks/useActiveTrack.js';
import { useCommunity } from '../../state/CommunityContext.jsx';
import { Link, useLocation } from 'react-router';
import { useI18n } from '../../i18n/LanguageContext.jsx';
import Icon from '../Icon.jsx';
import { NAV_ITEMS, sectionForPath } from './navigation.js';

export default function MainNav({ variant = 'bottom' }) {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const active = sectionForPath(pathname);
  const mobile = variant === 'bottom';
  const { inbox } = useCommunity();
  const unread = inbox && [...inbox.values()].some(entry => entry.hasUnread);
  const renderItem = (item) => (
    <li key={item.id}>
      <Link
        to={item.to}
        className={`main-nav__link${active === item.id ? ' active' : ''}`}
        aria-current={active === item.id ? 'page' : undefined}
        aria-label={t(item.labelKey)}
        aria-description={item.id === 'community' && unread ? t('chat.unread') : undefined}
      >
        <span className="nav-symbol">
          <Icon name={item.icon} size={mobile ? 21 : 18} />
          {item.id === 'community' && unread && <span className="chat-signal" />}
        </span>
        <span className="main-nav__label">
          <span className={item.id === 'me' ? 'nav-full' : undefined}>{t(item.labelKey)}</span>
          {item.id === 'me' && <span className="nav-short">{t('pulse.shortMe')}</span>}
        </span>
      </Link>
    </li>
  );

  return (
    <nav className={`main-nav main-nav--${variant}`} aria-label={t('nav.mainLabel')}>
      <ul className="main-nav__list" ref={useActiveTrack()}>
        {NAV_ITEMS.map(renderItem)}
      </ul>
    </nav>
  );
}
