import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import de from '../locales/de.json';

/**
 * Einfaches, zentrales i18n-System ohne zusätzliche Bibliothek.
 * Alle festen Texte stehen in src/locales/*.json.
 * Neue Sprache: JSON-Datei anlegen und hier in LANGUAGES + loaders eintragen.
 */
export const LANGUAGES = [
  { code: 'de', label: 'Deutsch', locale: 'de-DE' },
  { code: 'tr', label: 'Türkçe', locale: 'tr-TR' },
  { code: 'en', label: 'English', locale: 'en-GB' },
];

// Deutsch bleibt als Offline-Fallback verfügbar. Andere Sprachen nur bei Bedarf laden.
const loaders = {
  en: () => import('../locales/en.json'),
  tr: () => import('../locales/tr.json'),
};
const dictionaries = { de };
const supported = (code) => LANGUAGES.some((lang) => lang.code === code);
const DEFAULT_LANGUAGE = 'de';
const STORAGE_KEY = 'deutschconnect.language';

function detectInitialLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (supported(saved)) return saved;
  } catch {
    // localStorage nicht verfügbar (z. B. privater Modus) – Browsersprache verwenden
  }
  const browserLanguages = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const lang of browserLanguages) {
    const code = String(lang ?? '').slice(0, 2).toLowerCase();
    if (supported(code)) return code;
  }
  return DEFAULT_LANGUAGE;
}

function lookup(dictionary, key) {
  return key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), dictionary);
}

function resolve(dictionary, key, count) {
  if (typeof count === 'number') {
    const plural = lookup(dictionary, `${key}_${count === 1 ? 'one' : 'other'}`);
    if (typeof plural === 'string') return plural;
  }
  return lookup(dictionary, key);
}

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [requested, setRequested] = useState(detectInitialLanguage);
  const [language, setLanguage] = useState(() => dictionaries[requested] ? requested : null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (dictionaries[requested]) {
      setLanguage(requested);
      return;
    }
    // Bei schnellem Wechsel darf nur die letzte Auswahl übernommen werden.
    let active = true;
    loaders[requested]().then(
      (module) => {
        dictionaries[requested] = module.default;
        if (active) setLanguage(requested);
      },
      () => {
        if (!active) return;
        setFailed(true);
        setRequested(language ?? DEFAULT_LANGUAGE);
      },
    );
    return () => { active = false; };
  }, [requested, language]);

  useEffect(() => {
    if (!language) return;
    // Wichtig für korrekte Groß-/Kleinschreibung (z. B. türkisches İ/ı) und Screenreader
    document.documentElement.lang = language;
    if (failed) return;
    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Speichern nicht möglich – Sprache gilt dann nur für diese Sitzung
    }
  }, [language, failed]);

  const t = useCallback(
    (key, vars = {}) => {
      let value = resolve(dictionaries[language], key, vars.count);
      if (typeof value !== 'string') value = resolve(dictionaries[DEFAULT_LANGUAGE], key, vars.count);
      if (typeof value !== 'string') {
        if (import.meta.env.DEV) console.warn(`[i18n] Fehlende Übersetzung: ${key}`);
        return key;
      }
      return value.replace(/\{(\w+)\}/g, (match, name) => (vars[name] ?? match));
    },
    [language],
  );

  const value = useMemo(
    () => ({
      language,
      setLanguage(code) {
        if (supported(code)) {
          setFailed(false);
          setRequested(code);
        }
      },
      locale: LANGUAGES.find((l) => l.code === language)?.locale,
      t,
    }),
    [language, t],
  );

  if (!language) {
    return (
      <main className="app__main" aria-busy="true">
        <progress aria-label="Connect/ED" />
      </main>
    );
  }
  return (
    <LanguageContext.Provider value={value}>
      {failed && (
        <div className="notice notice--error" role="alert">
          {t('common.languageError')}
          <button type="button" className="btn btn--secondary" onClick={() => window.location.reload()}>
            {t('common.reload')}
          </button>
        </div>
      )}
      {children}
    </LanguageContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useI18n muss innerhalb von <LanguageProvider> verwendet werden.');
  return context;
}
