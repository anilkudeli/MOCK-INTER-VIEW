import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Skeleton, Toast } from '@components/common'
import { useAuth } from '@/context/AuthContext'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { GUEST_USER_ID } from '@/offline/database'
import {
  discardSyncItem,
  hasConflictResolver,
  listSyncItems,
  processSyncQueue,
  resolveSyncConflict,
  retrySyncItem,
} from '@/offline/syncQueue.js'

const operationLabels = {
  'job.save': 'offline.operations.saveJob',
  'job.unsave': 'offline.operations.unsaveJob',
  'profile.update': 'offline.operations.updateProfile',
  'notification.read': 'offline.operations.readNotification',
}

function getStatusTone(status) {
  if (status === 'succeeded') return 'success'
  if (status === 'failed' || status === 'conflict') return 'danger'
  if (status === 'syncing') return 'warning'
  return 'neutral'
}

export default function OfflineSyncPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const online = useOnlineStatus()
  const userId = user?.id || GUEST_USER_ID
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadedUserId, setLoadedUserId] = useState(userId)
  const [loadError, setLoadError] = useState(false)
  const [pendingDiscard, setPendingDiscard] = useState(null)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    try {
      setItems(await listSyncItems(userId))
      setLoadedUserId(userId)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    document.title = `${t('offline.syncTitle')} | Employment Platform`
    let active = true
    listSyncItems(userId)
      .then((nextItems) => {
        if (!active) return
        setItems(nextItems)
        setLoadError(false)
        setLoadedUserId(userId)
      })
      .catch(() => {
        if (!active) return
        setLoadError(true)
        setLoadedUserId(userId)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [userId, t])

  const isLoading = loading || loadedUserId !== userId

  const runAction = async (action, successMessage) => {
    setActionError('')
    setNotice('')
    try {
      await action()
      setNotice(t(successMessage))
      await refresh()
    } catch {
      setActionError(t('offline.actionFailed'))
    }
  }

  const retryItem = (item) => runAction(async () => {
    await retrySyncItem(item.id, userId)
    if (online) await processSyncQueue({ userId })
  }, 'offline.retryQueued')

  const chooseConflict = (item, decision) => runAction(
    () => resolveSyncConflict(item.id, decision, userId),
    decision === 'keep_mine' ? 'offline.keptMine' : 'offline.keptServer',
  )

  const confirmDiscard = () => {
    const item = pendingDiscard
    setPendingDiscard(null)
    if (item) runAction(() => discardSyncItem(item.id, userId), 'offline.itemDiscarded')
  }

  return (
    <main className="mx-auto grid max-w-5xl gap-5 px-4 py-8">
      <header className="grid gap-2">
        <h1 className="text-3xl font-bold">{t('offline.syncTitle')}</h1>
        <p className="text-neutral-700 dark:text-neutral-200">{t('offline.syncIntro')}</p>
        <Badge tone={online ? 'success' : 'warning'}>
          {online ? t('offline.online') : t('offline.offline')}
        </Badge>
      </header>

      {actionError && <Toast tone="danger" title={actionError} />}
      {notice && <Toast tone="neutral" title={notice} />}
      {isLoading ? (
        <div className="grid gap-3" aria-label={t('offline.loading')}>
          <Skeleton className="h-20" label={t('offline.loading')} />
          <Skeleton className="h-20" label={t('offline.loading')} />
        </div>
      ) : loadError ? (
        <ErrorState title={t('offline.storageUnavailableTitle')} description={t('offline.storageUnavailable')} action={<Button variant="secondary" onClick={refresh}>{t('offline.retry')}</Button>} />
      ) : items.length === 0 ? (
        <EmptyState title={t('offline.noQueueTitle')} description={t('offline.noQueueDescription')} />
      ) : (
        <ul className="grid gap-3">
          {items.map((item) => {
            const createdAt = new Date(item.createdAt)
            const timestamp = Number.isNaN(createdAt.getTime())
              ? item.createdAt
              : new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium', timeStyle: 'short' }).format(createdAt)
            const operationLabel = t(operationLabels[item.type] || 'offline.unknownOperation')
            const canUseServerVersion = item.serverVersion !== null && hasConflictResolver(item.type)
            let serverVersion = ''
            if (item.status === 'conflict' && item.serverVersion !== null) {
              try {
                serverVersion = JSON.stringify(item.serverVersion, null, 2)
              } catch {
                serverVersion = t('offline.serverVersionUnreadable')
              }
            }

            return (
              <li key={item.id} className="surface grid gap-3 rounded-lg p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="grid gap-1">
                    <h2 className="font-semibold">{operationLabel}</h2>
                    <time className="text-sm text-neutral-600 dark:text-neutral-300" dateTime={item.createdAt}>{timestamp}</time>
                  </div>
                  <Badge tone={getStatusTone(item.status)}>{t(`offline.status.${item.status}`)}</Badge>
                </div>
                {item.retryCount > 0 && <p className="text-sm">{t('offline.retryAttempt', { count: item.retryCount })}</p>}
                {item.lastErrorCode && <p role="status" className="text-sm text-red-800 dark:text-red-300">{t('offline.syncItemError', { code: item.lastErrorCode })}</p>}
                {item.status === 'conflict' && (
                  <div className="grid gap-3 rounded-md border border-amber-700 p-3">
                    <h3 className="font-semibold">{t('offline.conflictTitle')}</h3>
                    <p className="text-sm">{t('offline.conflictDescription')}</p>
                    {serverVersion && <pre className="max-h-48 overflow-auto rounded bg-neutral-100 p-3 text-xs dark:bg-neutral-900">{serverVersion}</pre>}
                    {!canUseServerVersion && <p className="text-sm text-amber-900 dark:text-amber-200">{t('offline.serverResolutionUnavailable')}</p>}
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => chooseConflict(item, 'keep_mine')}>{t('offline.keepMine')}</Button>
                      <Button size="sm" variant="secondary" disabled={!canUseServerVersion} onClick={() => chooseConflict(item, 'use_server')}>{t('offline.useServer')}</Button>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {['failed', 'conflict'].includes(item.status) && item.status !== 'conflict' && (
                    <Button size="sm" variant="secondary" onClick={() => retryItem(item)}>{t('offline.retry')}</Button>
                  )}
                  <Button size="sm" variant="danger" onClick={() => setPendingDiscard(item)}>{t('offline.discard')}</Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(pendingDiscard)}
        onClose={() => setPendingDiscard(null)}
        onConfirm={confirmDiscard}
        title={t('offline.discardTitle')}
        description={t('offline.discardDescription')}
        confirmLabel={t('offline.discard')}
        cancelLabel={t('offline.cancel')}
        closeLabel={t('offline.closeDialog')}
        destructive
      />
    </main>
  )
}
