import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

// Import translation files
import enTranslation from '../locales/en/translation.json';
import esTranslation from '../locales/es/translation.json';
import frTranslation from '../locales/fr/translation.json';
import deTranslation from '../locales/de/translation.json';
import itTranslation from '../locales/it/translation.json';
import ptTranslation from '../locales/pt/translation.json';
import jaTranslation from '../locales/ja/translation.json';
import koTranslation from '../locales/ko/translation.json';
import zhTranslation from '../locales/zh/translation.json';
import arTranslation from '../locales/ar/translation.json';

// Language configuration
export const languages = {
  en: { name: 'English', icon: 'Globe' },
  es: { name: 'Español', icon: 'Globe' },
  fr: { name: 'Français', icon: 'Globe' },
  de: { name: 'Deutsch', icon: 'Globe' },
  it: { name: 'Italiano', icon: 'Globe' },
  pt: { name: 'Português', icon: 'Globe' },
  ja: { name: '日本語', icon: 'Globe' },
  ko: { name: '한국어', icon: 'Globe' },
  zh: { name: '中文', icon: 'Globe' },
  ar: { name: 'العربية', icon: 'Globe' },
} as const;

export type Language = keyof typeof languages;

// Translation resources
const resources = {
  en: { translation: enTranslation },
  es: { translation: esTranslation },
  fr: { translation: frTranslation },
  de: { translation: deTranslation },
  it: { translation: itTranslation },
  pt: { translation: ptTranslation },
  ja: { translation: jaTranslation },
  ko: { translation: koTranslation },
  zh: { translation: zhTranslation },
  ar: { translation: arTranslation },
};

// i18n configuration
i18n
  .use(LanguageDetector) // Detect user language
  .use(initReactI18next) // Passes i18n down to react-i18next
  .init({
    resources,
    fallbackLng: 'en', // Fallback language
    debug: import.meta.env.DEV, // Enable debug mode in development

    // Language detection options
    detection: {
      order: ['localStorage', 'navigator', 'htmlTag', 'path', 'subdomain'],
      caches: ['localStorage'], // Save language preference in localStorage
      lookupLocalStorage: 'i18nextLng',
    },

    // Force base language codes only (e.g., 'en' instead of 'en-US')
    load: 'languageOnly',

    interpolation: {
      escapeValue: false, // Not needed for React as it escapes by default
    },

    // Preload languages for better performance
    preload: ['en', 'es', 'fr', 'ar'],

    // Namespace configuration
    defaultNS: 'translation',
    ns: ['translation'],

    // React i18next options
    react: {
      useSuspense: false, // Disable suspense to avoid loading issues
      bindI18n: 'languageChanged',
      bindI18nStore: '',
      transEmptyNodeValue: '',
      transSupportBasicHtmlNodes: true,
      transKeepBasicHtmlNodesFor: ['br', 'strong', 'i', 'em'],
    },

    // Keyseparator and nsSeparator
    keySeparator: '.',
    nsSeparator: ':',

    // Pluralization
    pluralSeparator: '_',
    contextSeparator: '_',
  });

// Helper functions for language normalization
function normalizeLanguageCode(code: string): Language {
  // Extract base language code (e.g., 'en-US' -> 'en')
  const baseCode = code.split('-')[0].toLowerCase();
  return (baseCode in languages ? baseCode : 'en') as Language;
}

export const getAvailableLanguages = () => Object.keys(languages) as Language[];

export const getLanguageInfo = (lang: Language) => languages[lang];

export const getCurrentLanguage = (): Language => {
  return normalizeLanguageCode(i18n.language);
};

export const changeLanguage = async (lang: Language) => {
  try {
    await i18n.changeLanguage(lang);
    // Store preference in localStorage
    localStorage.setItem('i18nextLng', lang);
    // Update document lang attribute for accessibility
    document.documentElement.lang = lang;
    return true;
  } catch (error) {
    console.error('Failed to change language:', error);
    return false;
  }
};


// Initialize document language
document.documentElement.lang = getCurrentLanguage();

export default i18n;