import { useCommunity } from '../../state/CommunityContext.jsx';
import { useActivity } from '../../state/ActivityContext.jsx';
import { Link } from 'react-router';
import { useI18n } from '../../i18n/LanguageContext.jsx';
import LanguageSwitcher from '../LanguageSwitcher.jsx';
import Icon from '../Icon.jsx';
import ProfileMenu from '../ProfileMenu.jsx';
import AccentPicker from '../AccentPicker.jsx';
import MainNav from './MainNav.jsx';

/**
 * Kopfleiste im Stil der Codex-Version: Marke links, auf dem Desktop die Hauptnavigation
 * in der Mitte, rechts Sprache und Profilmenü (dort auch Admin-Link und Konto).
 */
export default function TopBar() {
  const activity = useActivity();
  const { unreadThreads } = useCommunity();
  const unread = (activity?.feed.unread ?? 0) + unreadThreads;
  const { t } = useI18n();
  // Kennzeichen NUR bei „npm run dev:staging“ (Diagnose). „npm run dev“ und der öffentliche Build zeigen keins.
  const isStaging = import.meta.env.VITE_DC_TARGET === 'staging';
  return (
    <header className={`topbar${isStaging ? ' topbar--staging' : ''}`}>
      <div className="topbar__inner">
        <Link to="/" className="topbar__brand" aria-label={`Connect/ED · ${t('nav.home')}`}>
          <span className="brand-mark" aria-hidden="true">
            <Icon name="globe" size={22} />
          </span>
          <span className="topbar__brand-text">
            Connect<span className="brand-accent">/ED</span>
          </span>
        </Link>
        <MainNav variant="top" />
        <div className="topbar__actions">
          {/* Nur bei "npm run dev:staging": deutlich zeigen, dass das Test-Projekt aktiv ist */}
          {/* Auf schmalen Handys nur „STG“ (der volle Text bleibt für Screenreader erhalten) */}
          {isStaging && (
            <span className="demo-pill demo-pill--staging" title="DeutschConnect-Staging">
              <span className="demo-pill__long">STAGING</span>
              <span className="demo-pill__short" aria-hidden="true">STG</span>
            </span>
          )}
          {activity && (
            <Link to="/me/notifications" className="inbox-link" onClick={activity.refresh}
              aria-label={activity.ready ? t('pulse.count', { count: unread }) : t('pulse.title')}>
              <Icon name="bell" size={20} />
              {activity.ready && unread > 0 && <span>{unread}</span>}
            </Link>
          )}
          <AccentPicker />
          <LanguageSwitcher />
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
