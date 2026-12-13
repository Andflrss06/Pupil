import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import es from './locales/es.json'
import hi from './locales/hi.json'

export const LANGUAGES = ['en', 'es', 'hi'] as const
export type Language = (typeof LANGUAGES)[number]

const STORAGE_KEY = 'pupil.language'

function remember(language: string) {
  document.documentElement.lang = language
  try {
    localStorage.setItem(STORAGE_KEY, language)
  } catch {
    // Private mode: the choice just won't survive a reload.
  }
}

function storedLanguage(): Language {
  // A shared link can carry the language: /new?lang=hi
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('lang')
    if (fromUrl && (LANGUAGES as readonly string[]).includes(fromUrl)) return fromUrl as Language
  } catch {
    // No URL access (tests, non-browser render): fall through.
  }

  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (value && (LANGUAGES as readonly string[]).includes(value)) return value as Language
  } catch {
    // Ignore and fall back to English.
  }
  return 'en'
}

const initial = storedLanguage()

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    es: { translation: es },
    hi: { translation: hi },
  },
  lng: initial,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
})

remember(initial)
i18n.on('languageChanged', remember)

export default i18n
