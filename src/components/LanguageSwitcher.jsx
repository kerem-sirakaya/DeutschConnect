import { LANGUAGES, useI18n } from '../i18n/LanguageContext.jsx';
import MorphPicker from './MorphPicker.jsx';

const options = LANGUAGES.map(({ code, label }) => ({
  id: code, label, lang: code, content: code.toUpperCase(),
}));

export default function LanguageSwitcher() {
  const { language, setLanguage, t } = useI18n();
  return (
    <MorphPicker name="lang-switch" label={t('settings.language')}
      options={options} value={language} onSelect={setLanguage}>
      <span key={language} className="lang-switch__code">{language.toUpperCase()}</span>
    </MorphPicker>
  );
}
