import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { OfflineBanner } from '@components/common'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'

export function GlobalOfflineBanner() {
  const { t } = useTranslation()
  const online = useOnlineStatus()
  if (online) return null
  return (
    <div className="sticky top-0 z-50">
      <OfflineBanner online={false} />
      <div className="border-b border-amber-700 bg-amber-50 px-4 pb-2 text-center text-sm text-amber-950">
        <Link className="font-semibold underline" to="/offline/sync">{t('offline.openSync')}</Link>
      </div>
    </div>
  )
}

export function OnlineOnlyNotice({ online, className = '' }) {
  const { t } = useTranslation()
  if (online) return null
  return (
    <p role="status" className={`rounded-md border border-amber-700 bg-amber-50 p-3 text-sm text-amber-950 ${className}`}>
      {t('offline.operationRequiresInternet')}
    </p>
  )
}

export function OfflineLastUpdated({ date }) {
  const { t, i18n } = useTranslation()
  if (!date) return null
  const parsedDate = new Date(date)
  if (Number.isNaN(parsedDate.getTime())) return null
  const formattedDate = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsedDate)

  return (
    <p className="text-xs text-neutral-600 dark:text-neutral-300">
      {t('offline.lastUpdated')} <time dateTime={parsedDate.toISOString()}>{formattedDate}</time>
    </p>
  )
}
