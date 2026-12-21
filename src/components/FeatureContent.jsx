import { useAppState } from '../state/AppStateContext.jsx';
import { useI18n } from '../i18n/LanguageContext.jsx';
import PageHeader from './PageHeader.jsx';
import SectionNav from './SectionNav.jsx';

/** Nur den abhängigen Abschnitt ersetzen. Ohne children als Status neben Zählern nutzbar. */
export default function FeatureContent({ feature, page = false, children }) {
  const { t } = useI18n();
  const { eventsLoad, ideasLoad } = useAppState();
  const events = feature === 'events';
  const load = events ? eventsLoad : ideasLoad;
  if (load.status === 'ready') return children ?? null;

  const notice = load.status === 'error' ? (
    <div className="card stack" role="alert">
      <p className="notice notice--error">{t(events ? 'auth.errors.eventsLoad' : 'auth.errors.ideasLoad')}</p>
      <button type="button" className="btn btn--secondary btn--sm" onClick={load.reload}>
        {t('auth.retry')}
      </button>
    </div>
  ) : (
    <p className="muted" role="status">{t(events ? 'admin.events.loading' : 'admin.ideas.loading')}</p>
  );
  if (!page) return notice;
  return (
    <div className="page">
      <PageHeader title={t(events ? 'events.title' : 'ideas.title')} />
      <SectionNav section="discover" />
      {notice}
    </div>
  );
}
