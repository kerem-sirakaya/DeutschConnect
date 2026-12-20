import { useState } from 'react';
import { useI18n } from '../i18n/LanguageContext.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { authErrorKey } from '../lib/authValidation.js';
import Icon from './Icon.jsx';
import Logo from './Logo.jsx';
import BackButton from './BackButton.jsx';

/** Nur Sitzung und eigenes Profil sperren den Kontozugriff. */
export default function ProfileGate({ status }) {
  const { t } = useI18n();
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  const [logoutError, setLogoutError] = useState(null);

  const signOut = async () => {
    setBusy(true);
    try {
      const { error } = await auth.signOut();
      setLogoutError(authErrorKey(error));
    } catch (error) {
      setLogoutError(authErrorKey(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main id="main" className="app__main">
      <div className="page page--narrow">
        <BackButton />
        {status === 'loading' ? (
          <section className="card settings-block" role="status" aria-live="polite">
            <Logo size={32} />
            <p>{t(auth.loading ? 'auth.loading' : 'auth.gateLoading')}</p>
          </section>
        ) : (
          <section className="card settings-block" role="alert">
            <h1>{t(auth.sessionError ? 'auth.sessionLoadError' : 'auth.gateErrorTitle')}</h1>
            <p className="notice notice--error">
              <Icon name="info" size={16} />
              {t(authErrorKey(auth.sessionError ?? auth.profileError) ?? 'auth.profileMissing')}
            </p>
            <p className="muted">{t('auth.gateErrorText')}</p>
            {logoutError && <p className="notice notice--error">{t(logoutError)}</p>}
            <div className="form__actions">
              <button type="button" className="btn btn--secondary btn--sm" onClick={signOut} disabled={busy}>
                {busy ? t('auth.loading') : t('auth.logout')}
              </button>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={auth.sessionError ? auth.reloadSession : auth.reloadProfile}
                disabled={busy}
              >
                <Icon name="refresh" size={16} />
                {t('auth.retry')}
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
