import { Component, Suspense, useEffect, useRef } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { useI18n } from '../../i18n/LanguageContext.jsx';
import BottomNav from './BottomNav.jsx';
import TopBar from './TopBar.jsx';

// Fehler bleiben auf den Seiteninhalt begrenzt. Ein Reload holt auch nach einem
// Versionswechsel die aktuellen Chunk-URLs. Andere Routen bleiben erreichbar.
class PageBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <PageError /> : this.props.children;
  }
}

function PageError() {
  const { t } = useI18n();
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className="card stack" role="alert">
      <h1 ref={heading} tabIndex={-1}>{t('common.pageError')}</h1>
      <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
        {t('common.reload')}
      </button>
    </section>
  );
}

// Der Effekt läuft erst, wenn Suspense die neue Seite tatsächlich anzeigt.
function PageContent({ mainRef, previousPath }) {
  const { pathname } = useLocation();
  useEffect(() => {
    if (previousPath.current !== pathname) {
      const main = mainRef.current;
      (main?.querySelector('h1') ?? main)?.focus({ preventScroll: true });
      previousPath.current = pathname;
    }
  }, [pathname, mainRef, previousPath]);
  return <Outlet />;
}

/**
 * Grundgerüst der App im Codex-Layout: Kopfleiste (Desktop mit Hauptnavigation),
 * Inhalt, Fußzeile und schwebende Bottom-Navigation (Smartphone/Tablet).
 */
export default function AppShell() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const mainRef = useRef(null);
  const previousPath = useRef(pathname);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        {t('common.skipToContent')}
      </a>
      <TopBar />
      <main id="main" ref={mainRef} className="app__main" tabIndex={-1}>
        <PageBoundary key={pathname}>
          <Suspense fallback={<p className="card muted" role="status">{t('common.pageLoading')}</p>}>
            <PageContent mainRef={mainRef} previousPath={previousPath} />
          </Suspense>
        </PageBoundary>
      </main>
      <footer className="site-footer">
        <span>{t('common.footerNote')}</span>
        <Link to="/help">{t('nav.help')}</Link>
        <Link to="/about">{t('nav.about')}</Link>
      </footer>
      <BottomNav />
    </div>
  );
}
