import assert from 'node:assert/strict'
import test from 'node:test'
import {
  clearAssessmentDraft,
  loadAssessmentDraft,
  saveAssessmentDraft,
} from './assessmentDraft.js'
import { createOfflineCourseStore } from './offlineCourseStore.js'

function createMemoryStorage() {
  const records = new Map()
  return {
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
    removeItem: (key) => records.delete(key),
  }
}

function createFakeIndexedDB() {
  const records = new Map()
  let storeCreated = false
  const store = {
    put(record) {
      records.set(record.id, record)
      queueMicrotask(() => this.transaction.oncomplete?.())
      return {}
    },
    getAll() {
      const request = {}
      queueMicrotask(() => {
        request.result = [...records.values()]
        request.onsuccess?.()
        this.transaction.oncomplete?.()
      })
      return request
    },
    get(id) {
      const request = {}
      queueMicrotask(() => {
        request.result = records.get(id)
        request.onsuccess?.()
        this.transaction.oncomplete?.()
      })
      return request
    },
    delete(id) {
      records.delete(id)
      queueMicrotask(() => this.transaction.oncomplete?.())
      return {}
    },
  }
  const database = {
    objectStoreNames: { contains: () => storeCreated },
    createObjectStore() {
      storeCreated = true
      return {}
    },
    transaction() {
      const transaction = { objectStore: () => store }
      store.transaction = transaction
      return transaction
    },
    close() {},
  }
  return {
    open() {
      const request = { result: database }
      queueMicrotask(() => {
        if (!storeCreated) request.onupgradeneeded?.()
        request.onsuccess?.()
      })
      return request
    },
  }
}

test('assessment drafts survive reloads in the same account and clear on completion', () => {
  const storage = createMemoryStorage()
  const answers = { questionA: 'option-2', questionB: ['option-1', 'option-3'] }

  saveAssessmentDraft('assessment/one', { answers, expiresAt: 12345 }, storage, 'candidate-7')
  assert.deepEqual(loadAssessmentDraft('assessment/one', storage, 'candidate-7'), { answers, expiresAt: 12345 })
  assert.equal(loadAssessmentDraft('assessment/one', storage, 'candidate-8'), null)

  clearAssessmentDraft('assessment/one', storage, 'candidate-7')
  assert.equal(loadAssessmentDraft('assessment/one', storage, 'candidate-7'), null)
})

test('assessment draft loading reports corrupted saved data', () => {
  const storage = createMemoryStorage()
  storage.setItem('employment-platform:assessment-draft:v1:anonymous:assessment-1', '{')

  assert.throws(() => loadAssessmentDraft('assessment-1', storage), /saved assessment draft is invalid/i)
})

test('offline course storage saves complete course content for offline viewing and removal', async () => {
  const store = createOfflineCourseStore(() => createFakeIndexedDB())
  const course = {
    id: 'course-9',
    title: 'Course from backend',
    description: 'Course description',
    syllabus: ['Module one', 'Module two'],
  }

  await store.save(course)
  assert.deepEqual(await store.get('course-9'), {
    ...course,
    offlineSavedAt: (await store.get('course-9')).offlineSavedAt,
  })
  assert.equal((await store.list()).length, 1)
  await store.remove('course-9')
  assert.equal(await store.get('course-9'), undefined)
})

test('offline course storage rejects incomplete or unavailable records explicitly', async () => {
  const store = createOfflineCourseStore(() => undefined)
  await assert.rejects(() => store.save({ id: 'course-1' }), /include a title/i)
  await assert.rejects(() => store.list(), /IndexedDB is unavailable/i)
})
