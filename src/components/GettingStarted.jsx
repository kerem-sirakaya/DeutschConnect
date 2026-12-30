import { Link } from 'react-router';
import { useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { useActivity } from '../state/ActivityContext.jsx';
import { useI18n } from '../i18n/LanguageContext.jsx';
import Icon from './Icon.jsx';

const steps = [
  ['account', '/me/settings'],
  ['topics', '/me/interests'],
  ['privacy', '/me/sharing'],
  ['explore', '/discover'],
  ['people', '/community/people'],
];

export default function GettingStarted({ home = false }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const { prefs, toggle, now, temporary, syncStatus } = useActivity();
  const [open, setOpen] = useState(home);
  const done = steps.filter(([id]) => prefs.steps.includes(id)).length;
  const recent = now - Date.parse(user?.created_at) < 7 * 86400000;
  if (home && (['loading', 'offline'].includes(syncStatus) || !recent || prefs.steps.includes('skip') || done === steps.length)) return null;
  return (
    <section className="card guide">
      <button type="button" className="guide-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="sparkles" size={18} />
        {t('pulse.guide')} <span>{done}/{steps.length}</span>
        <Icon name="chevronRight" size={16} />
      </button>
      {open && (
        <>
          <p className="small muted">{t('pulse.optional')}</p>
          {steps.map(([id, to]) => (
            <div className="guide-step" key={id}>
              <label>
                <input type="checkbox" checked={prefs.steps.includes(id)} onChange={() => toggle('steps', id)}
                  aria-label={t('pulse.done', { step: t(`pulse.${id}`) })} />
              </label>
              <Link to={to}>{t(`pulse.${id}`)} <Icon name="chevronRight" size={16} /></Link>
            </div>
          ))}
          {temporary && <p role="status">{t('pulse.temporary')}</p>}
          {home && <button className="text-link" type="button" onClick={() => toggle('steps', 'skip')}>{t('pulse.skip')}</button>}
        </>
      )}
    </section>
  );
}
