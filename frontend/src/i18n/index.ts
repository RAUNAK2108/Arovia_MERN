import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import hi from './locales/hi.json';
import mr from './locales/mr.json';

// Supported languages. Keep this list in sync with the <select> options in
// LanguageSwitcher and Settings — adding a language means adding a locale
// JSON file here plus an entry in both places.
export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'mr', label: 'मराठी' },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

const STORAGE_KEY = 'arovia.language';

function storedLanguage(): LanguageCode {
  const saved = localStorage.getItem(STORAGE_KEY);
  return (SUPPORTED_LANGUAGES.some(l => l.code === saved) ? saved : 'en') as LanguageCode;
}

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, hi: { translation: hi }, mr: { translation: mr } },
  lng: storedLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

i18n.on('languageChanged', lng => localStorage.setItem(STORAGE_KEY, lng));

export default i18n;
