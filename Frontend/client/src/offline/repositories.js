import { activateOfflineUser, GUEST_USER_ID, offlineDb, setStoreLastSyncedAt } from './database.js'
import { enqueueOfflineOperation } from './syncQueue.js'

function getRecordId(record, fieldName, recordKey) {
  const value = record?.id ?? record?.[recordKey]
  if (value === undefined || value === null || String(value).trim() === '') {
    throw new Error(`The record must include ${fieldName}.`)
  }
  return String(value)
}

export async function cacheJobs(jobs, userId, database = offlineDb, date = new Date()) {
  if (!Array.isArray(jobs)) throw new Error('Job cache data must be an array.')
  const ownerId = await activateOfflineUser(userId, database)
  const cachedAt = date instanceof Date ? date.toISOString() : new Date(date).toISOString()
  await database.transaction('rw', database.jobsCache, async () => {
    await database.jobsCache.where('userId').equals(ownerId).delete()
    if (jobs.length) {
      await database.jobsCache.bulkPut(jobs.map((job) => ({
        userId: ownerId,
        jobId: getRecordId(job, 'job ID', 'jobId'),
        data: job,
        cachedAt,
      })))
    }
  })
  await setStoreLastSyncedAt('jobsCache', ownerId, cachedAt, database)
}

export async function getCachedJobs(userId = GUEST_USER_ID, database = offlineDb) {
  const ownerId = await activateOfflineUser(userId, database)
  const records = await database.jobsCache.where('userId').equals(ownerId).toArray()
  return records.sort((left, right) => right.cachedAt.localeCompare(left.cachedAt)).map((record) => record.data)
}

export async function cacheProfile(profile, userId, database = offlineDb, date = new Date()) {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
    throw new Error('Profile cache data must be an object.')
  }
  const ownerId = await activateOfflineUser(userId, database)
  const updatedAt = date instanceof Date ? date.toISOString() : new Date(date).toISOString()
  await database.profileCache.put({ userId: ownerId, data: profile, updatedAt })
  await setStoreLastSyncedAt('profileCache', ownerId, updatedAt, database)
}

export async function getCachedProfile(userId = GUEST_USER_ID, database = offlineDb) {
  const ownerId = await activateOfflineUser(userId, database)
  return database.profileCache.get(ownerId)
}

export async function saveProfileDraft(fields, userId = GUEST_USER_ID, database = offlineDb) {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    throw new Error('Profile draft fields must be an object.')
  }
  const ownerId = await activateOfflineUser(userId, database)
  const cachedProfile = await database.profileCache.get(ownerId)
  const data = { ...(cachedProfile?.data || {}), ...fields }
  await database.profileCache.put({
    userId: ownerId,
    data,
    updatedAt: new Date().toISOString(),
    syncState: 'pending',
  })
  return enqueueOfflineOperation('profile.update', { fields }, ownerId, database)
}

export async function getOfflineProfileDraft(userId = GUEST_USER_ID, database = offlineDb) {
  const cachedProfile = await getCachedProfile(userId, database)
  return cachedProfile?.data || null
}

export async function saveOfflineJob(job, userId = GUEST_USER_ID, database = offlineDb) {
  if (!job || typeof job !== 'object' || Array.isArray(job) || typeof job.title !== 'string' || !job.title.trim()) {
    throw new Error('A real job record with a title is required to save it offline.')
  }
  const ownerId = await activateOfflineUser(userId, database)
  const jobId = getRecordId(job, 'job ID', 'jobId')
  await database.savedJobs.put({
    userId: ownerId,
    jobId,
    data: job,
    savedAt: new Date().toISOString(),
  })
  return enqueueOfflineOperation('job.save', { jobId, job }, ownerId, database)
}

export async function unsaveOfflineJob(jobId, userId = GUEST_USER_ID, database = offlineDb) {
  if (jobId === undefined || jobId === null || String(jobId).trim() === '') {
    throw new Error('A valid job ID is required.')
  }
  const ownerId = await activateOfflineUser(userId, database)
  const id = String(jobId)
  await database.savedJobs.delete([ownerId, id])
  return enqueueOfflineOperation('job.unsave', { jobId: id }, ownerId, database)
}

export async function getSavedOfflineJobs(userId = GUEST_USER_ID, database = offlineDb) {
  const records = await getSavedOfflineJobRecords(userId, database)
  return records.map((record) => record.data)
}

export async function getSavedOfflineJobRecords(userId = GUEST_USER_ID, database = offlineDb) {
  const ownerId = await activateOfflineUser(userId, database)
  const records = await database.savedJobs.where('userId').equals(ownerId).toArray()
  return records.sort((left, right) => right.savedAt.localeCompare(left.savedAt))
}

export async function getSavedOfflineJobRecord(jobId, userId = GUEST_USER_ID, database = offlineDb) {
  if (jobId === undefined || jobId === null || String(jobId).trim() === '') {
    throw new Error('A valid job ID is required.')
  }
  const ownerId = await activateOfflineUser(userId, database)
  return database.savedJobs.get([ownerId, String(jobId)])
}

export async function cacheTrainingRecord(record, userId = GUEST_USER_ID, database = offlineDb, date = new Date()) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new Error('Training content must be an object.')
  }
  const ownerId = await activateOfflineUser(userId, database)
  const courseId = getRecordId(record, 'course ID', 'courseId')
  const cachedAt = date instanceof Date ? date.toISOString() : new Date(date).toISOString()
  await database.trainingContent.put({
    ...record,
    userId: ownerId,
    courseId,
    type: 'course',
    cachedAt,
  })
  await setStoreLastSyncedAt('trainingContent', ownerId, cachedAt, database)
}

export async function cacheNotifications(notifications, userId, database = offlineDb, date = new Date()) {
  if (!Array.isArray(notifications)) throw new Error('Notification cache data must be an array.')
  const ownerId = await activateOfflineUser(userId, database)
  const cachedAt = date instanceof Date ? date.toISOString() : new Date(date).toISOString()
  await database.transaction('rw', database.notifications, async () => {
    if (notifications.length) {
      await database.notifications.bulkPut(notifications.map((notification) => ({
        ...notification,
        userId: ownerId,
        id: getRecordId(notification, 'notification ID', 'notificationId'),
        cachedAt,
      })))
    }
  })
  await setStoreLastSyncedAt('notifications', ownerId, cachedAt, database)
}

export async function getCachedNotifications(userId = GUEST_USER_ID, database = offlineDb) {
  const ownerId = await activateOfflineUser(userId, database)
  const records = await database.notifications.where('userId').equals(ownerId).toArray()
  return records.sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}

export async function markOfflineNotificationRead(notificationId, userId = GUEST_USER_ID, database = offlineDb) {
  if (notificationId === undefined || notificationId === null || String(notificationId).trim() === '') {
    throw new Error('A valid notification ID is required.')
  }
  const ownerId = await activateOfflineUser(userId, database)
  const id = String(notificationId)
  const key = [ownerId, id]
  const notification = await database.notifications.get(key)
  if (!notification) throw new Error('The notification is not available in the offline cache.')
  const readAt = notification.readAt || new Date().toISOString()
  await database.notifications.put({ ...notification, readAt })
  return enqueueOfflineOperation('notification.read', { notificationId: id }, ownerId, database)
}
