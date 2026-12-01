# MockMate AI — Database Schema (Phase 3)

## Phase 3 collections

### users

- `_id`: ObjectId
- `name`: required string
- `email`: required unique lowercase string
- `passwordHash`: required hidden string
- `role`: `user | admin`
- `isEmailVerified`: boolean
- `status`: `active | suspended | deleted`
- `failedLoginAttempts`: non-negative integer
- `lockoutUntil`: optional Date
- `lastLoginAt`: optional Date
- verification/reset token hashes and expiry fields
- `localId`, `syncVersion`, `updatedAtSync`
- `activeInterviewSessionIds`: internal bounded reservation list for race-safe per-user concurrent session limits
- Mongoose timestamps

Indexes:

- unique `email`
- `role`
- `status`
- compound `status + role`
- `localId`

### refresh_tokens

- `userId`: User reference
- `tokenHash`: unique SHA-256 hash
- `tokenFamilyId`: refresh family identifier
- `device`, `ip`, `userAgent`
- `expiresAt`: TTL-indexed
- `revokedAt`, `replacedByTokenHash`, `createdByIp`
- Mongoose timestamps

Indexes:

- unique `tokenHash`
- TTL `expiresAt`
- `userId + revokedAt`

### notifications

- `userId`: User reference
- `type`: security/email/account/system
- `title`, `message`, `read`
- created timestamp

Indexes: `userId + createdAt`, `type`, `read`.

### audit_logs

- `actorId`: optional User reference
- `action`, `resource`, `ip`, `outcome`, `timestamp`

No password, token or API-key fields are modeled or allowed by the audit contract.

## Phase 4 additions

### skills

- `name`: display name
- `normalizedName`: unique lowercase lookup key
- `category`: skill category
- `aliases`: alternate names
- `isVerified`: catalog verification flag
- timestamps

A base reference catalog is seeded by `Backend/scripts/seed-skills.js`; it contains skill names and categories only, not fake user records.

### User embedded subdocuments

User profile fields remain in `users.profile` to avoid duplicate profile collections. User-owned subdocuments include:

- `skills[]`: Skill ObjectId reference, proficiency, years, updatedAt, version
- `education[]`: institution, degree, field, dates, grade, updatedAt, version
- `workExperience[]`: company, title, dates, description, technologies, updatedAt, version
- `careerPreferences`: targetRoleSlugs, experienceLevel, categories, dailyPracticeGoal, updatedAt, version

These subdocuments are owner-scoped and increment the parent `syncVersion` during writes. Target role slugs are designed as stable references for JobRoles, finalized in Phase 5.

### interview_sessions (Phase 7 contract)

Phase 4 uses the architecture-compatible contract for history reads: `userId`, status, mode, experience level, difficulty, categories, duration, score fields, clientId, version and soft-delete field.

## Phase 5 additions

### job_roles

- `title`, unique `slug`, `category`, `description`
- `defaultSkills`: Skill ObjectId references
- `supportedExperienceLevels`
- `isCustom`, `createdBy`, `isActive`
- timestamps

Indexes: unique slug, text title/description, category + active, custom + creator.

Seeded default roles: MERN Stack, Frontend, Backend, Full Stack, Python, Java, Data Analyst, Software Engineer and HR Interview.

### resumes

- owner `userId`
- original/stored filename, MIME, size and SHA-256 checksum
- private `storagePath`
- extracted text and parsed fields
- parsing status/confidence and inaccurate-extraction note
- version and primary flag
- timestamps and soft-delete field

Indexes: owner + primary, owner + creation time, parsing status and soft-delete.

The target-role slugs in User career preferences are validated against active JobRole slugs now. Custom roles remain isolated by `createdBy` and require owner authorization.

## Phase 7 interview collections

### interview_sessions

Reuses and extends the Phase 4 model: owner, role, optional resume, experience level, difficulty, categories, duration, mode, lifecycle status; server timer fields (`startedAt`, `pausedAt`, `accumulatedElapsedSeconds`, `completedAt`); question count/index and generation status; AI provider/model; operation/client ids; sync/version fields, last activity and soft-delete timestamp.

Indexes: owner + creation time; owner + status + creation time; unique owner + string `operationId` (partial index); status + last activity for expiry scans.

### interview_questions

Session, zero-based order, text, category, difficulty, type, optional parent-question reference, server `presentedAt`, expected keywords, `generatedBy { provider, model, promptVersion }`, timestamps. Unique index on session + order.

### interview_answers

Session, question, owner, answer text, optional audio reference/transcript, server submission time and time-taken seconds, attempt number (fixed at 1), operation id, version/syncVersion and timestamps. Unique indexes on owner + session + operation id and session + question + attempt number; owner/session/submission time index for history.

Completion does not set scores; evaluation remains Phase 8.

```mermaid
erDiagram
  USER ||--o{ INTERVIEW_SESSION : owns
  JOB_ROLE ||--o{ INTERVIEW_SESSION : configures
  RESUME o|--o{ INTERVIEW_SESSION : optional_context
  INTERVIEW_SESSION ||--o{ INTERVIEW_QUESTION : contains
  INTERVIEW_SESSION ||--o{ INTERVIEW_ANSWER : receives
  INTERVIEW_QUESTION ||--o{ INTERVIEW_ANSWER : answered_by
  INTERVIEW_QUESTION o|--o{ INTERVIEW_QUESTION : follow_up_parent
```

### interview_evaluations (Phase 8)

Each record is one versioned per-answer evaluation and retains its source and metadata:

- owner/session/question/answer references
- `criteriaScores` for all seven rubric criteria
- `criterionSources` labels each score as `ai_estimate`, `rule_based` or `hybrid`
- deterministic keyword, length and time components
- weighted question score, feedback, strengths, weaknesses, improvements, sample answer and recommended topics
- provider/model/prompt/rubric metadata, evaluated timestamp, `scoreType`, confidence note and disclaimer
- `evaluationVersion` and `isCurrent`; prior versions remain retained

Indexes: session + question + current flag, session + evaluation version, answer + evaluation version.

Sessions store only the compact `evaluationStatus` and `evaluationSummary` fields. The detailed per-question data remains in `interview_evaluations`, avoiding duplicated answer evaluation records.

### interview_reports (Phase 10)

- unique session plus report version, owner, optional role reference
- attempt number and generated timestamp
- score snapshot: overall/per-category/per-criterion/question scores
- strengths, weaknesses, recommendations
- previous-report comparison with score/category deltas
- carried score-type labels and disclaimer

Indexes: session+version, owner+role+attempt, owner+generated timestamp.

### user_analytics (Phase 10)

- unique user reference
- totals, average score, category/skill averages, communication average
- weak-area entries and progress timeline
- last computation timestamp and computation version

The analytics document is precomputed after report generation and rebuilt on demand. Admin overview aggregation uses only totals and averages, never personal records.

### voice_audio (Phase 9)

- owner, optional session/question references
- `kind`: `answer | tts`
- private `storagePath`, MIME, size, duration, SHA-256 checksum, original name
- `textHash` for question-TTS cache lookup
- transcription status, soft-delete timestamp

Indexes cover owner/quota, session/question audio, and TTS cache key.

### transcriptions (Phase 9)

- unique audio reference, owner, session and question references
- engine text, optional corrected text, language/confidence
- provider/model/engine metadata, status, error code and retry count
- start/completion timestamps

A successful or corrected transcript updates `interview_answers.answerText` and `interview_answers.transcript` and retains `interview_answers.audioRef`, allowing Phase 8 to evaluate the transcript.

## Relationships

```mermaid
erDiagram
  USER ||--o{ REFRESH_TOKEN : owns
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ AUDIT_LOG : generates

  USER {
    ObjectId _id
    string email
    string passwordHash
    string role
    string status
  }
  REFRESH_TOKEN {
    ObjectId _id
    ObjectId userId
    string tokenHash
    string tokenFamilyId
    datetime expiresAt
  }
  NOTIFICATION {
    ObjectId _id
    ObjectId userId
    string type
    boolean read
  }
  AUDIT_LOG {
    ObjectId _id
    ObjectId actorId
    string action
    string outcome
  }
```

## Phase 11 synchronization collections

### Sync-enabled domain documents

User profile, interview session/question/answer, evaluation, report, and resume schemas have a stable `clientId`, `syncVersion`, `updatedAtSync`, and select-hidden `syncOutbox`. Writes through document `save`, `findOneAndUpdate`, and `updateOne` append a sanitized event in the same MongoDB document update. The outbox event stores operation id, owner, device, entity type/id, operation type, base version, and payload. The materializer copies events to `offline_sync_operations` and removes the embedded copy only after the operation is durable. Voice re-recording soft-deletes prior answers with `deletedAt`; active-answer uniqueness excludes tombstones, while operation-id lookup retains deleted rows so replay cannot create a duplicate.

The client ID index is unique for string IDs, excluding legacy null values. Existing Mongo `_id` references remain in their current schemas; complete local/cloud ID mapping and reference translation are not yet in place.

User authentication includes a select-hidden `authTokenVersion` counter. Access and refresh tokens carry its current value; logout/session revocation and password changes increment it so middleware rejects outstanding tokens. Local access and refresh signatures use separate environment secrets.

### offline_sync_operations

Fields: `operationId` (unique UUID), `userId`, `deviceId`, `entityType`, stable `entityId`, `operationType` (`create|update|delete`), sanitized `payload`, `baseVersion`, `status` (`pending|in_progress|synced|failed|conflict|dead_letter`), `attemptCount`, `nextRetryAt`, `lastError`, `createdAt`, `updatedAt`, and `syncedAt`.

Indexes: unique operation id; status + retry time + creation time; owner + device + creation time.

### sync_documents

Normalized sync receiver record with `userId`, `entityType`, `entityId`, server `version`, payload, `deletedAt` tombstone, and server `updatedAt`. A unique `(userId, entityType, entityId)` index prevents duplicate normalized records; owner + update time supports pull.

### sync_conflicts

Stores unique `conflictId`, operation id, owner/device, entity type/id, base version, local/remote snapshots, status, resolution, and timestamps. Indexed by owner + status + creation time.

### sync_devices

Stores owner, device id, display name, last-seen timestamp, pull cursor, and revocation timestamp. Unique `(userId, deviceId)` index prevents duplicate device registrations.

### Non-synchronized collections/data

Refresh tokens, local signing secrets, system settings, audio bytes, cached TTS, and analytics aggregates are not synchronized. Analytics are rebuilt from domain data. Resume sync is metadata/checksum only; the private file path and file bytes are excluded.

> Standalone MongoDB does not provide multi-document transactions. The embedded outbox avoids requiring a replica set, but only for the documented single-document save/update paths; bulk updates, direct collection writes, and hard deletes are outside this guarantee. `SyncDocument` does not yet hydrate the normal domain collections.
