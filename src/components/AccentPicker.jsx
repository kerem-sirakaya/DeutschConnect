import { useI18n } from '../i18n/LanguageContext.jsx';
import { ACCENTS, ACCENT_NAME_KEYS, chooseAccent } from '../lib/theme.js';
import { useAccent } from '../hooks/useAccent.js';
import Icon from './Icon.jsx';
import MorphPicker from './MorphPicker.jsx';

export default function AccentPicker() {
  const { t } = useI18n();
  const accent = useAccent();
  const options = ACCENTS.map(({ id, swatch }) => ({
    id,
    label: t(ACCENT_NAME_KEYS[id]),
    content: (
      <span className="accent-option__swatch" style={{ '--swatch': swatch }} aria-hidden="true">
        {accent === id && <Icon name="check" size={18} />}
      </span>
    ),
  }));
  return (
    <MorphPicker name="accent-menu" label={t('appearance.paletteButton')}
      options={options} value={accent} onSelect={chooseAccent}>
      <Icon name="palette" size={20} />
    </MorphPicker>
  );
}
