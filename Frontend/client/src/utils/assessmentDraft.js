const DRAFT_VERSION = 1
const DRAFT_PREFIX = 'employment-platform:assessment-draft:v1'

function getStorage(storage) {
  const resolvedStorage = storage || globalThis.sessionStorage
  if (!resolvedStorage) throw new Error('Session storage is unavailable.')
  return resolvedStorage
}

function getDraftKey(assessmentId, accountId) {
  if (assessmentId === undefined || assessmentId === null || String(assessmentId).trim() === '') {
    throw new Error('A valid assessment ID is required.')
  }
  const accountScope = accountId === undefined || accountId === null ? 'anonymous' : String(accountId)
  return `${DRAFT_PREFIX}:${encodeURIComponent(accountScope)}:${encodeURIComponent(String(assessmentId))}`
}

export function saveAssessmentDraft(assessmentId, draft, storage, accountId) {
  if (!draft || typeof draft.answers !== 'object' || draft.answers === null || Array.isArray(draft.answers)) {
    throw new Error('Assessment answers must be an object.')
  }
  if (!Number.isFinite(draft.expiresAt)) throw new Error('A valid assessment expiry time is required.')

  const payload = JSON.stringify({
    version: DRAFT_VERSION,
    answers: draft.answers,
    expiresAt: draft.expiresAt,
  })
  getStorage(storage).setItem(getDraftKey(assessmentId, accountId), payload)
}

export function loadAssessmentDraft(assessmentId, storage, accountId) {
  const rawDraft = getStorage(storage).getItem(getDraftKey(assessmentId, accountId))
  if (rawDraft === null) return null

  let draft
  try {
    draft = JSON.parse(rawDraft)
  } catch (error) {
    throw new Error('The saved assessment draft is invalid.', { cause: error })
  }
  if (
    draft?.version !== DRAFT_VERSION
    || !draft.answers
    || typeof draft.answers !== 'object'
    || Array.isArray(draft.answers)
    || !Number.isFinite(draft.expiresAt)
  ) {
    throw new Error('The saved assessment draft is invalid.')
  }
  return { answers: draft.answers, expiresAt: draft.expiresAt }
}

export function clearAssessmentDraft(assessmentId, storage, accountId) {
  getStorage(storage).removeItem(getDraftKey(assessmentId, accountId))
}
