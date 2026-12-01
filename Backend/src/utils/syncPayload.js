export const syncEntityFields = {
  session: new Set(['status', 'experienceLevel', 'difficulty', 'categories', 'durationMinutes', 'questionCount', 'mode', 'startedAt', 'pausedAt', 'completedAt', 'currentQuestionIndex', 'totalQuestions', 'lastActivityAt', 'overallScore', 'scoreType', 'deletedAt', 'clientId']),
  question: new Set(['sessionId', 'order', 'text', 'category', 'difficulty', 'type', 'parentQuestionId', 'presentedAt', 'expectedKeywords', 'generatedBy', 'clientId']),
  answer: new Set(['sessionId', 'questionId', 'answerText', 'transcript', 'submittedAt', 'timeTakenSeconds', 'attemptNumber', 'operationId', 'deletedAt', 'clientId']),
  evaluation: new Set(['sessionId', 'questionId', 'answerId', 'criteriaScores', 'criterionSources', 'deterministicComponents', 'questionScore', 'feedback', 'strengths', 'weaknesses', 'improvements', 'modelSampleAnswer', 'recommendedTopics', 'evaluationMetadata', 'scoreType', 'confidenceNote', 'disclaimer', 'evaluationVersion', 'isCurrent', 'clientId']),
  report: new Set(['sessionId', 'jobRoleId', 'attemptNumber', 'snapshot', 'strengths', 'weaknesses', 'recommendations', 'comparison', 'scoreType', 'scoreTypeLabels', 'disclaimer', 'reportVersion', 'generatedAt', 'deletedAt', 'clientId']),
  resume: new Set(['originalFileName', 'mimeType', 'size', 'checksum', 'parsingStatus', 'parsingConfidence', 'parsingNote', 'parsed', 'isPrimary', 'deletedAt', 'clientId']),
  profile: new Set(['name', 'email', 'profile', 'skills', 'education', 'workExperience', 'careerPreferences', 'clientId'])
};

export function sanitizeSyncPayload(value, entityType, { strict = false } = {}, depth = 0) {
  if (depth > 12) throw new Error('Sync payload is too deeply nested');
  if (Array.isArray(value)) return value.slice(0, 1000).map((item) => sanitizeSyncPayload(item, entityType, { strict }, depth + 1));
  if (!value || typeof value !== 'object') return value;
  const result = {};
  for (const [key, child] of Object.entries(value)) {
    if (key.startsWith('$') || key.includes('.')) throw new Error('Sync payload contains an unsafe field');
    if (/(password|token|secret|storagepath|credential|audio(ref)?)/i.test(key)) continue;
    if (depth === 0 && !syncEntityFields[entityType]?.has(key)) {
      if (strict) throw new Error(`Field ${key} is not syncable for ${entityType}`);
      continue;
    }
    result[key] = sanitizeSyncPayload(child, entityType, { strict }, depth + 1);
  }
  return result;
}

export function syncableSnapshot(document, entityType) {
  const source = typeof document.toObject === 'function'
    ? document.toObject({ depopulate: true, getters: false, virtuals: false })
    : document;
  const selected = {};
  for (const field of syncEntityFields[entityType] || []) {
    if (source[field] !== undefined) selected[field] = source[field];
  }
  return sanitizeSyncPayload(selected, entityType);
}
