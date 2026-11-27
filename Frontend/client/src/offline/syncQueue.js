import { z } from 'zod'
import { activateOfflineUser, GUEST_USER_ID, offlineDb } from './database.js'

export const syncOperationTypes = [
  'job.save',
  'job.unsave',
  'profile.update',
  'notification.read',
]

const operationSchemas = {
  'job.save': z.object({
    jobId: z.string().trim().min(1),
    job: z.object({
      id: z.union([z.string(), z.number()]).optional(),
      jobId: z.union([z.string(), z.number()]).optional(),
      title: z.string().trim().min(1),
    }).passthrough().refine((job) => job.id !== undefined || job.jobId !== undefined),
  }).passthrough(),
  'job.unsave': z.object({ jobId: z.string().trim().min(1) }).passthrough(),
  'profile.update': z.object({
    fields: z.record(z.string(), z.unknown()),
  }).passthrough(),
  'notification.read': z.object({ notificationId: z.string().trim().min(1) }).passthrough(),
}

const handlers = new Map()
const conflictResolvers = new Map()
const MAX_RETRIES = 5
const MAX_BACKOFF_MS = 5 * 60 * 1000
const STALE_SYNC_MS = 5 * 60 * 1000

function createQueueId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `sync-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function queueOrder(left, right) {
  return left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id)
}

function getErrorCode(error) {
  return error?.code || error?.response?.data?.code || 'sync_failed'
}

function getServerVersion(error) {
  return error?.serverVersion
    ?? error?.response?.data?.serverVersion
    ?? error?.response?.data?.currentVersion
    ?? null
}

export function registerSyncHandler(type, handler) {
  if (!syncOperationTypes.includes(type) || typeof handler !== 'function') {
    throw new Error('A supported sync operation and handler are required.')
  }
  handlers.set(type, handler)
  return () => {
    if (handlers.get(type) === handler) handlers.delete(type)
  }
}

export function registerConflictResolver(type, resolver) {
  if (!syncOperationTypes.includes(type) || typeof resolver !== 'function') {
    throw new Error('A supported sync operation and conflict resolver are required.')
  }
  conflictResolvers.set(type, resolver)
  return () => {
    if (conflictResolvers.get(type) === resolver) conflictResolvers.delete(type)
  }
}

export function hasConflictResolver(type) {
  return conflictResolvers.has(type)
}

export async function enqueueOfflineOperation(type, payload, userId = GUEST_USER_ID, database = offlineDb) {
  const schema = operationSchemas[type]
  if (!schema) throw new Error(`Unsupported offline operation: ${type}`)
  const parsedPayload = schema.parse(payload)
  const ownerId = await activateOfflineUser(userId, database)
  const item = {
    id: createQueueId(),
    type,
    payload: parsedPayload,
    userId: ownerId,
    createdAt: new Date().toISOString(),
    retryCount: 0,
    status: 'pending',
    nextRetryAt: null,
    lastErrorCode: null,
    serverVersion: null,
  }
  await database.syncQueue.add(item)
  return item
}

export async function listSyncItems(userId = GUEST_USER_ID, database = offlineDb) {
  const ownerId = await activateOfflineUser(userId, database)
  const items = await database.syncQueue.where('userId').equals(ownerId).toArray()
  return items.sort(queueOrder)
}

export async function processSyncQueue({
  userId = GUEST_USER_ID,
  database = offlineDb,
  now = Date.now(),
  maxRetries = MAX_RETRIES,
} = {}) {
  if (globalThis.navigator && !globalThis.navigator.onLine) return { processed: 0, stopped: 'offline' }
  const ownerId = await activateOfflineUser(userId, database)
  let items = await database.syncQueue.where('userId').equals(ownerId).toArray()
  for (const item of items) {
    const syncStartedAt = Date.parse(item.syncStartedAt || item.createdAt)
    if (item.status === 'syncing' && Number.isFinite(syncStartedAt) && now - syncStartedAt >= STALE_SYNC_MS) {
      await database.syncQueue.update(item.id, {
        status: 'failed',
        lastErrorCode: 'sync_interrupted',
        failedAt: new Date(now).toISOString(),
      })
    }
  }
  items = items.sort(queueOrder)
  let processed = 0

  for (const item of items) {
    if (item.status !== 'pending') continue
    if (item.nextRetryAt && Date.parse(item.nextRetryAt) > now) {
      return { processed, stopped: 'backoff', retryAt: item.nextRetryAt }
    }

    const handler = handlers.get(item.type)
    if (!handler) {
      await database.syncQueue.update(item.id, {
        status: 'failed',
        lastErrorCode: 'handler_unavailable',
        failedAt: new Date(now).toISOString(),
      })
      return { processed, stopped: 'handler_unavailable' }
    }

    const claimed = await database.transaction('rw', database.syncQueue, async () => {
      const currentItem = await database.syncQueue.get(item.id)
      if (!currentItem || currentItem.status !== 'pending') return false
      await database.syncQueue.update(item.id, {
        status: 'syncing',
        syncStartedAt: new Date(now).toISOString(),
      })
      return true
    })
    if (!claimed) continue
    try {
      await handler(item.payload, {
        userId: ownerId,
        serverVersion: item.serverVersion,
        conflictResolution: item.conflictResolution || null,
      })
      await database.syncQueue.update(item.id, {
        status: 'succeeded',
        succeededAt: new Date(now).toISOString(),
        lastErrorCode: null,
        nextRetryAt: null,
        syncStartedAt: null,
      })
      processed += 1
    } catch (error) {
      const serverVersion = getServerVersion(error)
      const statusCode = error?.status || error?.response?.status
      if (statusCode === 409 || serverVersion !== null) {
        await database.syncQueue.update(item.id, {
          status: 'conflict',
          serverVersion,
          lastErrorCode: 'conflict',
          nextRetryAt: null,
          syncStartedAt: null,
        })
        return { processed, stopped: 'conflict' }
      }

      const retryCount = item.retryCount + 1
      const retryDelay = Math.min(1000 * (2 ** (retryCount - 1)), MAX_BACKOFF_MS)
      await database.syncQueue.update(item.id, {
        status: retryCount >= maxRetries ? 'failed' : 'pending',
        retryCount,
        nextRetryAt: retryCount >= maxRetries ? null : new Date(now + retryDelay).toISOString(),
        lastErrorCode: getErrorCode(error),
        syncStartedAt: null,
      })
      return {
        processed,
        stopped: retryCount >= maxRetries ? 'failed' : 'retry',
        retryAt: retryCount >= maxRetries ? null : new Date(now + retryDelay).toISOString(),
      }
    }
  }

  return { processed, stopped: null }
}

export async function retrySyncItem(id, userId = GUEST_USER_ID, database = offlineDb) {
  const ownerId = await activateOfflineUser(userId, database)
  const item = await database.syncQueue.get(id)
  if (!item || item.userId !== ownerId) throw new Error('The sync item is unavailable.')
  if (!['failed', 'conflict'].includes(item.status)) throw new Error('Only failed or conflicted sync items can be retried.')
  await database.syncQueue.update(id, {
    status: 'pending',
    retryCount: 0,
    nextRetryAt: null,
    lastErrorCode: null,
    conflictResolution: 'keep_mine',
  })
}

export async function discardSyncItem(id, userId = GUEST_USER_ID, database = offlineDb) {
  const ownerId = await activateOfflineUser(userId, database)
  const item = await database.syncQueue.get(id)
  if (!item || item.userId !== ownerId) throw new Error('The sync item is unavailable.')
  await database.syncQueue.delete(id)
}

export async function resolveSyncConflict(id, decision, userId = GUEST_USER_ID, database = offlineDb) {
  const ownerId = await activateOfflineUser(userId, database)
  const item = await database.syncQueue.get(id)
  if (!item || item.userId !== ownerId || item.status !== 'conflict') {
    throw new Error('The sync conflict is unavailable.')
  }
  if (decision === 'keep_mine') {
    await database.syncQueue.update(id, {
      status: 'pending',
      retryCount: 0,
      nextRetryAt: null,
      lastErrorCode: null,
      conflictResolution: 'keep_mine',
    })
    return
  }
  if (decision !== 'use_server') throw new Error('Choose a supported conflict resolution.')

  const resolver = conflictResolvers.get(item.type)
  if (!resolver) throw new Error('A domain-specific server-version resolver is required.')
  await resolver(item, item.serverVersion, { database, userId: ownerId })
  await database.syncQueue.update(id, {
    status: 'succeeded',
    resolvedAt: new Date().toISOString(),
    resolution: 'use_server',
    lastErrorCode: null,
  })
}
