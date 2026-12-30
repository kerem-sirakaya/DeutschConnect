import { Link } from 'react-router';
import AppearanceSettings from '../components/AppearanceSettings.jsx';
import Icon from '../components/Icon.jsx';
import { useActiveTrack } from '../hooks/useActiveTrack.js';
import { LANGUAGES, useI18n } from '../i18n/LanguageContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import AccountCard from '../components/AccountCard.jsx';

export default function SettingsPage() {
  const { t, language, setLanguage } = useI18n();

  return (
    <div className="page page--narrow settings-page">
      <PageHeader title={t('settings.title')} backTo="/me" />

      <section className="card settings-block" aria-labelledby="settings-language">
        <h2 id="settings-language"><Icon name="globe" size={20} />{t('settings.language')}</h2>
        <div className="language-options" ref={useActiveTrack()} role="radiogroup" aria-labelledby="settings-language">
          {LANGUAGES.map((lang) => (
            <label key={lang.code} className="language-option">
              <input
                className="visually-hidden"
                type="radio"
                name="language"
                value={lang.code}
                checked={language === lang.code}
                onChange={() => setLanguage(lang.code)}
              />
              <span lang={lang.code}>{lang.label}</span>
            </label>
          ))}
        </div>
      </section>

      <AppearanceSettings />

      <Link to="/me/sharing" className="card sharing-link">
        <Icon name="shield" size={20} />
        <span>{t('profiles.sharingTitle')}</span>
        <Icon name="chevronRight" size={18} />
      </Link>

      <section className="card settings-block" aria-labelledby="settings-account">
        <h2 id="settings-account"><Icon name="user" size={20} />{t('auth.accountTitle')}</h2>
        <AccountCard />
      </section>
    </div>
  );
}
