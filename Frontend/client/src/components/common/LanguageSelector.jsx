import { useTranslation } from 'react-i18next'

const languages = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
]

export default function LanguageSelector({ compact = false, className = '' }) {
  const { t, i18n } = useTranslation()
  const language = languages.some(({ code }) => code === i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : 'en'

  return (
    <label className={`inline-flex min-h-11 items-center gap-2 px-2 text-sm font-medium ${className}`}>
      <span className={compact ? 'sr-only' : undefined}>{t('nav.language')}</span>
      <select
        aria-label={t('nav.language')}
        value={language}
        onChange={(event) => i18n.changeLanguage(event.target.value)}
        className={`min-h-10 ${compact ? 'w-[4.5rem] px-1' : 'w-32 px-2'} max-w-full rounded border border-neutral-300 bg-white text-neutral-900 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-50`}
      >
        {languages.map(({ code, label }) => (
          <option key={code} value={code}>{label}</option>
        ))}
      </select>
    </label>
  )
}
