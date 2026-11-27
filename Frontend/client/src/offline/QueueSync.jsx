import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/AuthContext'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { processSyncQueue } from './syncQueue.js'

const QueueSyncContext = createContext({ error: false })

export function OfflineQueueSyncProvider({ children }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const online = useOnlineStatus()
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!online || !user?.id) return undefined
    let active = true
    let retryTimer

    const sync = async () => {
      try {
        const result = await processSyncQueue({ userId: user.id })
        if (!active) return
        setError(false)
        if (result.retryAt) {
          const delay = Math.max(0, Date.parse(result.retryAt) - Date.now())
          retryTimer = window.setTimeout(sync, delay)
        }
      } catch {
        if (active) setError(true)
      }
    }

    sync()
    return () => {
      active = false
      if (retryTimer) window.clearTimeout(retryTimer)
    }
  }, [online, user?.id])

  const value = useMemo(() => ({ error }), [error])
  return (
    <QueueSyncContext.Provider value={value}>
      {children}
      {error && (
        <p role="alert" className="fixed bottom-4 left-4 right-4 z-[60] mx-auto max-w-xl rounded-md border border-red-700 bg-red-50 p-3 text-sm text-red-950 shadow-lg">
          {t('offline.syncError')}
        </p>
      )}
    </QueueSyncContext.Provider>
  )
}

export function useQueueSyncStatus() {
  return useContext(QueueSyncContext)
}
