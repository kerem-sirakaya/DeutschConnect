import { useI18n } from '../i18n/LanguageContext.jsx';
import { ACCENTS, ACCENT_NAME_KEYS, DEFAULT_ACCENT, chooseAccent } from '../lib/theme.js';
import { useAccent } from '../hooks/useAccent.js';
import Icon from './Icon.jsx';

export default function AppearanceSettings() {
  const { t } = useI18n();
  const accent = useAccent();
  const choose = chooseAccent;
  return (
    <section className="card settings-block" aria-labelledby="settings-appearance">
      <div className="palette-heading">
        <h2 id="settings-appearance"><Icon name="palette" size={20} />{t('appearance.accentLegend')}</h2>
        <button type="button" className="icon-button" disabled={accent === DEFAULT_ACCENT}
          title={t('appearance.reset')} aria-label={t('appearance.reset')}
          onClick={() => choose(DEFAULT_ACCENT)}>
          <Icon name="refresh" size={18} />
        </button>
      </div>
      <fieldset className="swatches">
        <legend className="visually-hidden">{t('appearance.accentLegend')}</legend>
        {ACCENTS.map(({ id, swatch }) => (
          <label key={id} title={t(ACCENT_NAME_KEYS[id])}>
            <input type="radio" name="accent" value={id} checked={id === accent}
              aria-label={t(ACCENT_NAME_KEYS[id])} onChange={() => choose(id)} />
            <span className="accent-option__swatch" style={{ '--swatch': swatch }} aria-hidden="true">
              {id === accent && <Icon name="check" size={20} />}
            </span>
          </label>
        ))}
      </fieldset>
      <p className="small muted" aria-live="polite">
        <strong>{t(ACCENT_NAME_KEYS[accent])}</strong> · {t('appearance.localOnly')}
      </p>
    </section>
  );
}
