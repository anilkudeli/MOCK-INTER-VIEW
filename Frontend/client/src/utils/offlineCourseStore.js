import { activateOfflineUser, GUEST_USER_ID, offlineDb } from '../offline/database.js'

function validateCourse(course) {
  if (!course || typeof course !== 'object' || Array.isArray(course)) {
    throw new Error('A course record is required.')
  }
  if (course.id === undefined || course.id === null || String(course.id).trim() === '') {
    throw new Error('The course record must include an ID.')
  }
  if (typeof course.title !== 'string' || course.title.trim() === '') {
    throw new Error('The course record must include a title.')
  }
  return { ...course, id: String(course.id) }
}

export function createOfflineCourseStore(database = offlineDb) {
  return {
    async save(course, userId = GUEST_USER_ID) {
      const record = validateCourse(course)
      const ownerId = await activateOfflineUser(userId, database)
      const cachedCourse = {
        ...record,
        userId: ownerId,
        courseId: String(record.id),
        type: 'course',
        cachedAt: new Date().toISOString(),
        offlineSavedAt: new Date().toISOString(),
      }
      await database.trainingContent.put(cachedCourse)
      return cachedCourse
    },
    async list(userId = GUEST_USER_ID) {
      const ownerId = await activateOfflineUser(userId, database)
      const records = await database.trainingContent
        .where('userId')
        .equals(ownerId)
        .and((record) => record.type === 'course')
        .toArray()
      return records.sort((left, right) => right.cachedAt.localeCompare(left.cachedAt))
    },
    async get(courseId, userId = GUEST_USER_ID) {
      if (courseId === undefined || courseId === null || String(courseId).trim() === '') {
        throw new Error('A valid course ID is required.')
      }
      const ownerId = await activateOfflineUser(userId, database)
      return database.trainingContent.get([ownerId, String(courseId)])
    },
    async remove(courseId, userId = GUEST_USER_ID) {
      if (courseId === undefined || courseId === null || String(courseId).trim() === '') {
        throw new Error('A valid course ID is required.')
      }
      const ownerId = await activateOfflineUser(userId, database)
      return database.trainingContent.delete([ownerId, String(courseId)])
    },
  }
}

const offlineCourseStore = createOfflineCourseStore()

export const saveCourseOffline = (course) => offlineCourseStore.save(course)
export const getSavedCourses = () => offlineCourseStore.list()
export const getSavedCourse = (courseId) => offlineCourseStore.get(courseId)
export const removeSavedCourse = (courseId) => offlineCourseStore.remove(courseId)
