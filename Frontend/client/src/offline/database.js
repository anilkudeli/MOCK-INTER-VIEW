import Dexie from 'dexie'

export const GUEST_USER_ID = 'guest'
export const OFFLINE_STORE_NAMES = [
  'savedJobs',
  'jobsCache',
  'profileCache',
  'trainingContent',
  'notifications',
  'syncQueue',
]

const DATABASE_NAME = 'employment-platform-offline'
const ACTIVE_USER_KEY = 'activeUserId'
const PRIVATE_CACHE_PREFIX = 'api-'

export function createOfflineDatabase(name = DATABASE_NAME) {
  const database = new Dexie(name)

  database.version(1).stores({
    courses: 'id',
  })

  database.version(2).stores({
    courses: 'id',
    savedJobs: '[userId+jobId], userId, jobId, savedAt',
    jobsCache: '[userId+jobId], userId, jobId, cachedAt',
    profileCache: 'userId, updatedAt',
    trainingContent: '[userId+courseId], userId, courseId, type, cachedAt',
    notifications: '[userId+id], userId, id, createdAt, readAt',
    syncQueue: 'id, userId, type, status, createdAt, nextRetryAt',
    meta: 'key, userId, storeName, lastSyncedAt',
  }).upgrade(async (transaction) => {
    const legacyCourses = await transaction.table('courses').toArray()
    if (legacyCourses.length) {
      const cachedAt = new Date().toISOString()
      await transaction.table('trainingContent').bulkPut(legacyCourses.map((course) => ({
        ...course,
        userId: GUEST_USER_ID,
        courseId: String(course.id),
        type: 'course',
        cachedAt: course.offlineSavedAt || cachedAt,
      })))
      await transaction.table('meta').put({ key: ACTIVE_USER_KEY, userId: GUEST_USER_ID })
    }
    await transaction.table('courses').clear()
  })

  return database
}

export const offlineDb = createOfflineDatabase()

function getUserId(userId) {
  if (userId === undefined || userId === null || String(userId).trim() === '') {
    return GUEST_USER_ID
  }
  return String(userId)
}

async function clearDatabase(database) {
  await database.transaction('rw', ...database.tables, async () => {
    await Promise.all(database.tables.map((table) => table.clear()))
  })
}

async function clearPrivateApiCaches() {
  if (!globalThis.caches) return
  const cacheNames = await globalThis.caches.keys()
  await Promise.all(
    cacheNames
      .filter((name) => name.startsWith(PRIVATE_CACHE_PREFIX))
      .map((name) => globalThis.caches.delete(name)),
  )
}

function clearSessionOfflineData() {
  if (!globalThis.sessionStorage) return
  const keys = []
  for (let index = 0; index < globalThis.sessionStorage.length; index += 1) {
    const key = globalThis.sessionStorage.key(index)
    if (key?.startsWith('employment-platform:')) keys.push(key)
  }
  keys.forEach((key) => globalThis.sessionStorage.removeItem(key))
}

export async function activateOfflineUser(userId, database = offlineDb) {
  const nextUserId = getUserId(userId)
  let changedUser = false
  await database.transaction('rw', ...database.tables, async () => {
    const activeUser = await database.meta.get(ACTIVE_USER_KEY)
    if (activeUser && activeUser.userId !== nextUserId) {
      changedUser = true
      await Promise.all(
        database.tables
          .filter((table) => table.name !== 'meta')
          .map((table) => table.clear()),
      )
      await database.meta.clear()
    }
    await database.meta.put({ key: ACTIVE_USER_KEY, userId: nextUserId })
  })

  if (changedUser) {
    clearSessionOfflineData()
    await clearPrivateApiCaches()
  }
  return nextUserId
}

export async function clearOfflineData(database = offlineDb) {
  const errors = []
  try {
    await clearDatabase(database)
  } catch (error) {
    errors.push(error)
  }
  try {
    clearSessionOfflineData()
  } catch (error) {
    errors.push(error)
  }
  try {
    await clearPrivateApiCaches()
  } catch (error) {
    errors.push(error)
  }
  if (errors.length) {
    throw new AggregateError(errors, 'Could not clear all offline data.')
  }
}

export async function setStoreLastSyncedAt(storeName, userId, date = new Date(), database = offlineDb) {
  const scope = await activateOfflineUser(userId, database)
  const lastSyncedAt = date instanceof Date ? date.toISOString() : new Date(date).toISOString()
  await database.meta.put({
    key: `${scope}:${storeName}`,
    userId: scope,
    storeName,
    lastSyncedAt,
  })
  return lastSyncedAt
}

export async function getStoreLastSyncedAt(storeName, userId, database = offlineDb) {
  const scope = await activateOfflineUser(userId, database)
  const record = await database.meta.get(`${scope}:${storeName}`)
  return record?.lastSyncedAt || null
}
