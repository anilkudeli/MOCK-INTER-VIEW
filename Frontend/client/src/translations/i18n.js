import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import commonEn from './locales/en/common.json'
import navEn from './locales/en/nav.json'
import authEn from './locales/en/auth.json'
import jobsEn from './locales/en/jobs.json'
import dashboardEn from './locales/en/dashboard.json'
import trainingEn from './locales/en/training.json'
import validationEn from './locales/en/validation.json'
import errorsEn from './locales/en/errors.json'
import commonTe from './locales/te/common.json'
import navTe from './locales/te/nav.json'
import authTe from './locales/te/auth.json'
import jobsTe from './locales/te/jobs.json'
import dashboardTe from './locales/te/dashboard.json'
import trainingTe from './locales/te/training.json'
import validationTe from './locales/te/validation.json'
import errorsTe from './locales/te/errors.json'
import commonHi from './locales/hi/common.json'
import navHi from './locales/hi/nav.json'
import authHi from './locales/hi/auth.json'
import jobsHi from './locales/hi/jobs.json'
import dashboardHi from './locales/hi/dashboard.json'
import trainingHi from './locales/hi/training.json'
import validationHi from './locales/hi/validation.json'
import errorsHi from './locales/hi/errors.json'

const languageStorageKey = 'app-language'
const supportedLanguages = ['en', 'te', 'hi']

function getInitialLanguage() {
  if (typeof window === 'undefined') return 'en'

  try {
    const storedLanguage = window.localStorage.getItem(languageStorageKey)
    return supportedLanguages.includes(storedLanguage) ? storedLanguage : 'en'
  } catch (error) {
    console.error('Unable to restore the saved language preference.', error)
    return 'en'
  }
}

function syncDocumentLanguage(language) {
  const selectedLanguage = language.split('-')[0]
  if (typeof document !== 'undefined') document.documentElement.lang = selectedLanguage
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(languageStorageKey, selectedLanguage)
  } catch (error) {
    console.error('Unable to save the language preference.', error)
  }
}

i18n.use(initReactI18next).init({
  resources: {
    en: {
      common: commonEn,
      nav: navEn,
      auth: authEn,
      jobs: jobsEn,
      dashboard: dashboardEn,
      training: trainingEn,
      validation: validationEn,
      errors: errorsEn,
    },
    te: {
      common: commonTe,
      nav: navTe,
      auth: authTe,
      jobs: jobsTe,
      dashboard: dashboardTe,
      training: trainingTe,
      validation: validationTe,
      errors: errorsTe,
    },
    hi: {
      common: commonHi,
      nav: navHi,
      auth: authHi,
      jobs: jobsHi,
      dashboard: dashboardHi,
      training: trainingHi,
      validation: validationHi,
      errors: errorsHi,
    },
  },
  lng: getInitialLanguage(),
  supportedLngs: supportedLanguages,
  fallbackLng: 'en',
  defaultNS: 'common',
  fallbackNS: ['nav', 'auth', 'jobs', 'dashboard', 'training', 'validation', 'errors'],
  interpolation: { escapeValue: false },
})

i18n.on('languageChanged', syncDocumentLanguage)
syncDocumentLanguage(i18n.resolvedLanguage || i18n.language || 'en')

export default i18n
