import test, { afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import {
  activateOfflineUser,
  clearOfflineData,
  createOfflineDatabase,
} from './database.js'
import { saveOfflineJob } from './repositories.js'
import {
  enqueueOfflineOperation,
  listSyncItems,
  processSyncQueue,
  registerConflictResolver,
  registerSyncHandler,
  resolveSyncConflict,
} from './syncQueue.js'

const databases = []
const originalNavigator = globalThis.navigator

beforeEach(() => {
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { onLine: true },
  })
})

function createTestDatabase() {
  const database = createOfflineDatabase(`offline-test-${randomUUID()}`)
  databases.push(database)
  return database
}

afterEach(async () => {
  await Promise.all(databases.splice(0).map(async (database) => {
    database.close()
    await database.delete()
  }))
  if (originalNavigator === undefined) delete globalThis.navigator
  else Object.defineProperty(globalThis, 'navigator', { configurable: true, value: originalNavigator })
})

test('upgrades legacy saved courses into the user-scoped training store', async () => {
  const name = `offline-migration-${randomUUID()}`
  const legacyDatabase = new Dexie(name)
  legacyDatabase.version(1).stores({ courses: 'id' })
  await legacyDatabase.open()
  await legacyDatabase.table('courses').add({ id: 21, title: 'Cached course' })
  legacyDatabase.close()

  const database = createOfflineDatabase(name)
  databases.push(database)
  await database.open()

  assert.deepEqual(await database.courses.toArray(), [])
  assert.equal((await database.trainingContent.get(['guest', '21']))?.title, 'Cached course')
  assert.equal((await database.meta.get('activeUserId'))?.userId, 'guest')
})

test('clears private offline records when the active user changes', async () => {
  const database = createTestDatabase()
  await activateOfflineUser('candidate-a', database)
  await database.profileCache.put({ userId: 'candidate-a', data: { fullName: 'A' } })
  await activateOfflineUser('candidate-b', database)

  assert.equal(await database.profileCache.count(), 0)
  assert.equal((await database.meta.get('activeUserId'))?.userId, 'candidate-b')
})

test('clears offline stores on logout', async () => {
  const database = createTestDatabase()
  await activateOfflineUser('candidate-a', database)
  await database.savedJobs.put({
    userId: 'candidate-a',
    jobId: 'job-1',
    data: { id: 'job-1', title: 'Developer' },
    savedAt: new Date().toISOString(),
  })

  await clearOfflineData(database)
  assert.equal(await database.savedJobs.count(), 0)
  assert.equal(await database.meta.count(), 0)
})

test('accepts a saved job identified by jobId when queuing it', async () => {
  const database = createTestDatabase()
  const item = await saveOfflineJob({ jobId: 'job-1', title: 'Developer' }, 'candidate-a', database)

  assert.equal(item.payload.jobId, 'job-1')
  assert.equal((await listSyncItems('candidate-a', database))[0].type, 'job.save')
})

test('replays queued operations in creation order', async () => {
  const database = createTestDatabase()
  const handled = []
  const unregister = registerSyncHandler('job.unsave', async ({ jobId }) => handled.push(jobId))
  try {
    await enqueueOfflineOperation('job.unsave', { jobId: 'first' }, 'candidate-a', database)
    await new Promise((resolve) => setTimeout(resolve, 2))
    await enqueueOfflineOperation('job.unsave', { jobId: 'second' }, 'candidate-a', database)
    const expectedOrder = (await listSyncItems('candidate-a', database)).map((item) => item.payload.jobId)

    const result = await processSyncQueue({ userId: 'candidate-a', database })

    assert.equal(result.processed, 2)
    assert.deepEqual(handled, expectedOrder)
    assert.ok((await listSyncItems('candidate-a', database)).every((item) => item.status === 'succeeded'))
  } finally {
    unregister()
  }
})

test('applies exponential backoff and exposes server-version conflicts', async () => {
  const database = createTestDatabase()
  const unregisterRetry = registerSyncHandler('job.unsave', async () => {
    throw Object.assign(new Error('temporarily unavailable'), { code: 'offline_test' })
  })
  try {
    const item = await enqueueOfflineOperation('job.unsave', { jobId: 'job-1' }, 'candidate-a', database)
    const now = Date.now()
    const retry = await processSyncQueue({ userId: 'candidate-a', database, now })
    assert.equal(retry.stopped, 'retry')
    assert.equal(retry.retryAt, new Date(now + 1000).toISOString())

    const backoff = await processSyncQueue({ userId: 'candidate-a', database, now: now + 500 })
    assert.equal(backoff.stopped, 'backoff')
    assert.equal((await database.syncQueue.get(item.id)).retryCount, 1)
  } finally {
    unregisterRetry()
  }

  const unregisterConflict = registerSyncHandler('job.unsave', async () => {
    throw Object.assign(new Error('conflict'), {
      status: 409,
      serverVersion: { revision: 3 },
    })
  })
  const unregisterResolver = registerConflictResolver('job.unsave', async (item, serverVersion, { database, userId }) => {
    await database.meta.put({
      key: `resolved:${item.id}`,
      userId,
      storeName: 'job.unsave',
      serverVersion,
    })
  })
  try {
    await processSyncQueue({ userId: 'candidate-a', database, now: Date.now() + 2000 })
    const [item] = await listSyncItems('candidate-a', database)
    assert.equal(item.status, 'conflict')
    assert.deepEqual(item.serverVersion, { revision: 3 })

    await resolveSyncConflict(item.id, 'use_server', 'candidate-a', database)
    assert.equal((await database.syncQueue.get(item.id)).status, 'succeeded')
    assert.deepEqual((await database.meta.get(`resolved:${item.id}`)).serverVersion, { revision: 3 })
  } finally {
    unregisterConflict()
    unregisterResolver()
  }
})

test('marks stale in-progress operations failed rather than silently replaying them', async () => {
  const database = createTestDatabase()
  const item = await enqueueOfflineOperation('notification.read', { notificationId: 'notice-1' }, 'candidate-a', database)
  const now = Date.now()
  await database.syncQueue.update(item.id, {
    status: 'syncing',
    syncStartedAt: new Date(now - 6 * 60 * 1000).toISOString(),
  })

  await processSyncQueue({ userId: 'candidate-a', database, now })

  const recovered = await database.syncQueue.get(item.id)
  assert.equal(recovered.status, 'failed')
  assert.equal(recovered.lastErrorCode, 'sync_interrupted')
})
