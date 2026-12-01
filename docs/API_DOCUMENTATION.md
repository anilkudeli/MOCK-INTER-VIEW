# MockMate AI — API Documentation (Phase 3)

All registered route methods and paths are represented in Swagger at `/api/docs`; verify parity and operation completeness with `cd Backend; npm run verify:api-contract`. Each operation has a summary, unique operation ID, declared path parameters, and a response schema. JSON success and error responses use the common envelope schemas; file/audio/PDF downloads are documented as binary. Request-body schemas are defined where available but are not yet exhaustive for every endpoint. The endpoint-by-endpoint authorization inventory is [ENDPOINT_AUTHORIZATION.md](./ENDPOINT_AUTHORIZATION.md).

The verifier checks route parity, operation metadata, path-parameter declarations, and success/error response schemas. Runtime contract checks exercise all registered operations in offline mode; this does not replace resource-ownership checks or prove the complete business schema of every response.

All APIs use:

```json
{"success":true,"message":"","data":{},"error":null}
```

Error APIs use:

```json
{"success":false,"message":"","data":null,"error":{"code":"","details":[]}}
```

### Captured startup responses

The following responses were captured by `npm run verify:startup-modes` using a real backend process and a standalone MongoDB memory server in `APP_MODE=offline`.

Request:

```http
GET /api/v1/health
```

Response:

```json
{
  "success": true,
  "message": "Service is alive",
  "data": { "status": "alive" },
  "error": null
}
```

Request:

```http
GET /api/v1/system/mode
```

Response (connection state is runtime-specific):

```json
{
  "success": true,
  "message": "Operating mode retrieved",
  "data": {
    "configuredMode": "offline",
    "effectiveMode": "offline",
    "override": null,
    "cloudReachable": false,
    "lastProbeAt": null,
    "lastProbeError": null,
    "hysteresis": { "successes": 0, "failures": 0, "threshold": 2 },
    "storage": { "local": { "status": "connected", "readyState": 1 } }
  },
  "error": null
}
```

## POST /api/v1/auth/register

- Authentication: none
- Body: `{ "name": "Test User", "email": "test@example.com", "password": "Valid!Password1" }`
- Validation: name 2–100 characters, normalized email, password policy
- Success: `201`
- Captured test example:

```json
{
  "success":true,
  "message":"Registration successful",
  "data":{"user":{"id":"...","name":"Test User","email":"test@example.com","role":"user","isEmailVerified":false,"status":"active"},"verificationRequired":true,"emailDelivery":"captured_in_test"},
  "error":null
}
```

Errors: `400 VALIDATION_ERROR`, `409 CONFLICT`.

## POST /api/v1/auth/login

- Authentication: none
- Body: `{ "email": "test@example.com", "password": "Valid!Password1" }`
- Success: `200` access and refresh JWT plus safe user data
- Errors: `401 INVALID/UNAUTHORIZED`, `403 Email verification required`, `429 account lockout/rate limit`

Real test success shape:

```json
{"success":true,"message":"Login successful","data":{"user":{"id":"...","name":"Test User","email":"test@example.com","role":"user","isEmailVerified":true,"status":"active","lastLoginAt":"..."},"accessToken":"...","refreshToken":"..."},"error":null}
```

## POST /api/v1/auth/refresh-token

- Authentication: refresh JWT in body
- Body: `{ "refreshToken": "..." }`
- Success: new access/refresh pair
- Errors: `401 INVALID/expired/reuse`, `429` rate limit

## POST /api/v1/auth/logout

- Authentication: bearer access JWT
- Body: `{ "refreshToken": "...", "all": false }`
- Success: `200`
- If `all=true`, all active sessions are revoked.

## POST /api/v1/auth/logout-all

- Authentication: bearer access JWT
- Success: `200`

## POST /api/v1/auth/forgot-password

- Authentication: none
- Body: `{ "email": "test@example.com" }`
- Success: generic `200`, not revealing account existence

## POST /api/v1/auth/reset-password

- Authentication: none
- Body: `{ "token": "...", "password": "NewValid!Password2" }`
- Success: `200`
- Errors: `400` invalid/expired/reused token

## POST /api/v1/auth/change-password

- Authentication: bearer access JWT
- Body: `{ "currentPassword":"Valid!Password1", "newPassword":"Changed!Password2" }`
- Success: `200` and all sessions revoked

## GET /api/v1/auth/verify-email/:token

- Authentication: none
- Success: `200`
- Errors: `400` invalid/expired token

## POST /api/v1/auth/resend-verification

- Authentication: none
- Body: `{ "email":"test@example.com" }`
- Success: generic `200`

## GET /api/v1/auth/me

- Authentication: bearer access JWT
- Success: `200` safe user data

## PATCH /api/v1/auth/me

- Authentication: bearer access JWT
- Body: `{ "name":"Updated Name" }`
- Success: `200`

## DELETE /api/v1/auth/me

- Authentication: bearer access JWT
- Sets status to `deleted` and revokes sessions

## GET /api/v1/auth/sessions

- Authentication: bearer access JWT
- Success: `200` array of safe session metadata; raw refresh tokens are never returned

## DELETE /api/v1/auth/sessions/:id

- Authentication: bearer access JWT
- Ownership: session must belong to authenticated user
- Success: `200`; foreign or missing sessions return `404`

## Phase 6 AI endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/ai/status` | Bearer | Provider and model availability without secrets |
| POST | `/api/v1/ai/test` | Bearer/admin | Run small provider test prompt |
| POST | `/api/v1/resumes/:id/questions/generate` | Bearer/owner | Generate resume-based questions with the provider engine |

AI status response example:

```json
{"success":true,"message":"AI provider status retrieved","data":{"mode":"offline","providers":[{"status":"not_configured","provider":"ollama","model":null}]},"error":null}
```

Generation output stores/returns `provider`, `model`, `promptVersion`, and AI-estimate disclaimer fields where applicable. API keys are never present in generation responses.

## Phase 5 job-role endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/job-roles` | Public | Search/list active roles |
| GET | `/api/v1/job-roles/:id` | Public | Retrieve role |
| GET | `/api/v1/job-roles/experience-levels` | Public | List supported levels |
| POST | `/api/v1/job-roles` | Bearer | Create owned custom role |
| PATCH | `/api/v1/job-roles/:id` | Bearer/owner | Update owned custom role |
| DELETE | `/api/v1/job-roles/:id` | Bearer/owner | Delete owned custom role |
| PATCH | `/api/v1/job-roles/:id/admin` | Admin | Manage global/any role |

## Phase 5 resume endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/v1/resumes` | Bearer | Upload PDF/DOCX resume |
| GET | `/api/v1/resumes` | Bearer | List owned resumes |
| GET | `/api/v1/resumes/:id` | Bearer/owner | Retrieve resume metadata |
| GET | `/api/v1/resumes/:id/download` | Bearer/owner | Download private resume |
| PUT | `/api/v1/resumes/:id` | Bearer/owner | Replace file or edit parsed fields |
| PATCH | `/api/v1/resumes/:id/primary` | Bearer/owner | Set primary resume |
| DELETE | `/api/v1/resumes/:id` | Bearer/owner | Soft-delete record and remove file |
| POST | `/api/v1/resumes/:id/reparse` | Bearer/owner | Re-run deterministic extraction |

Resume upload request: `multipart/form-data` field `resume`.

Resume response includes `parsingStatus`, `parsingConfidence`, deterministic parsed fields and a parsing note. AI-generated resume enrichment is not exposed in this phase.

## Phase 4 user endpoints

All user endpoints require bearer authentication.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/users/me/profile` | Retrieve profile and embedded career data |
| PATCH | `/api/v1/users/me/profile` | Update headline, bio, phone or location |
| GET | `/api/v1/users/skills/catalog` | List shared skill catalog |
| GET | `/api/v1/users/me/skills` | List user skills |
| POST | `/api/v1/users/me/skills` | Add skill reference |
| PATCH | `/api/v1/users/me/skills/:id` | Update skill entry |
| DELETE | `/api/v1/users/me/skills/:id` | Remove skill entry |
| GET | `/api/v1/users/me/education` | List education entries |
| POST | `/api/v1/users/me/education` | Add education entry |
| PATCH | `/api/v1/users/me/education/:id` | Update education entry |
| DELETE | `/api/v1/users/me/education/:id` | Remove education entry |
| GET | `/api/v1/users/me/experience` | List work experience |
| POST | `/api/v1/users/me/experience` | Add work experience |
| PATCH | `/api/v1/users/me/experience/:id` | Update work experience |
| DELETE | `/api/v1/users/me/experience/:id` | Remove work experience |
| PUT | `/api/v1/users/me/preferences` | Update career preferences |
| PUT | `/api/v1/users/me/target-roles` | Update stable target-role slugs |
| GET | `/api/v1/users/me/interviews` | Paginated interview history |

Admin endpoints require bearer authentication and the `admin` role:

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/admin/users` | Paginated/searchable user list |
| GET | `/api/v1/admin/users/:id` | Retrieve user without password hash |
| PATCH | `/api/v1/admin/users/:id/suspend` | Suspend user |
| PATCH | `/api/v1/admin/users/:id/activate` | Activate user |
| PATCH | `/api/v1/admin/users/:id/role` | Change user/admin role |
| DELETE | `/api/v1/admin/users/:id` | Soft-delete user |

### Profile example

```json
{
  "success":true,
  "message":"Profile updated",
  "data":{"id":"...","name":"Test User","email":"test@example.com","profile":{"headline":"Backend Engineer","bio":"Builds APIs","phone":"","location":"Hyderabad"}},
  "error":null
}
```

### History example

```json
{
  "success":true,
  "message":"Interview history retrieved",
  "data":{"items":[],"pagination":{"page":1,"limit":20,"total":0,"totalPages":0,"hasNext":false,"hasPrevious":false}},
  "error":null
}
```

Validation and error examples:

- Education/work date reversal: `400 BAD_REQUEST`
- Duplicate user skill: `409 CONFLICT`
- Foreign subresource: `404 NOT_FOUND`
- Non-admin using admin route: `403 FORBIDDEN`
- Suspended account using protected route: `401 UNAUTHORIZED`

## Verification examples captured in test runs

- Register: pass
- Duplicate email: `409 CONFLICT`
- Weak/invalid registration: `400 BAD_REQUEST`
- Wrong/nonexistent/unverified login: `401/401/403`
- Refresh rotation: pass
- Refresh reuse: `401 UNAUTHORIZED`
- Logout: pass
- Reset reused token: `400 BAD_REQUEST`
- Account lockout: `429 TOO_MANY_REQUESTS`
- Tampered access JWT: `401 UNAUTHORIZED`
- NoSQL login payload: `400 BAD_REQUEST`

## Phase 7 — Interview Management

All endpoints are under `/api/v1/interviews` and require a bearer access token. Foreign-owned and unknown sessions both return `404`.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/` | Create with operation-ID idempotency |
| GET | `/` | Paginated history; optional status/mode filters and sort |
| GET | `/:id` | Retrieve an owned session |
| DELETE | `/:id` | Soft-delete an owned session |
| POST | `/:id/start`, `/pause`, `/resume`, `/complete`, `/cancel` | Apply lifecycle transition |
| POST | `/:id/questions/generate` | Generate/persist questions via Phase 6 AI service |
| GET | `/:id/questions`, `/:id/questions/next` | List or retrieve/present next unanswered question |
| POST | `/:id/questions/:qid/follow-up` | Generate a follow-up from the submitted answer |
| POST | `/:id/answers` | Submit an answer idempotently |
| GET | `/:id/answers`, `/:id/progress` | Retrieve answers and server-calculated progress/timer |

### Create request

Required body: `jobRoleId`, `experienceLevel`, `difficulty`, `categories` (1–20), `durationMinutes` (5–180) and `operationId` (8–128 chars). Optional: owned `resumeId`, `mode` (`text|voice`) and `questionCount` (1–20). The job role must be active and support the selected experience level.

```json
{
  "jobRoleId": "<JobRole ObjectId>",
  "experienceLevel": "Intermediate",
  "difficulty": "medium",
  "categories": ["Backend"],
  "durationMinutes": 30,
  "mode": "text",
  "questionCount": 3,
  "operationId": "create-operation-0001"
}
```

### Answer request and behavior

```json
{
  "questionId": "<InterviewQuestion ObjectId>",
  "answerText": "I used Node.js and MongoDB.",
  "operationId": "answer-operation-0001"
}
```

Question must belong to the session and first be returned by `questions/next`. The same operation ID returns the existing answer; a different operation ID cannot answer an already answered question. `timeTakenSeconds` is calculated from server-managed question `presentedAt`, not trusted from a client field. Test results verify persisted provider/model/prompt version, idempotent retry, one-winner concurrent answer submission, validation, ownership, pause/resume timing, stale expiry, and that evaluation/scores remain unset. Test ObjectIds and timestamps are dynamic and intentionally not copied into these docs.

Captured test response examples (Mongo ObjectIds and timestamps redacted):

```json
{
  "success": true,
  "message": "Interview created",
  "data": {
    "_id": "<ObjectId>",
    "status": "created",
    "userId": "<ObjectId>",
    "jobRoleId": "<ObjectId>",
    "experienceLevel": "Intermediate",
    "difficulty": "medium",
    "categories": ["Backend"],
    "durationMinutes": 30,
    "questionCount": 3,
    "mode": "text",
    "totalQuestions": 0,
    "questionGenerationStatus": "not_started",
    "version": 1,
    "syncVersion": 1
  },
  "error": null
}
```

```json
{
  "success": true,
  "message": "Answer submitted",
  "data": {
    "_id": "<ObjectId>",
    "sessionId": "<ObjectId>",
    "questionId": "<ObjectId>",
    "userId": "<ObjectId>",
    "answerText": "I used Node.js and MongoDB.",
    "timeTakenSeconds": 0,
    "attemptNumber": 1,
    "operationId": "answer-operation-0001",
    "version": 1,
    "syncVersion": 1
  },
  "error": null
}
```

```mermaid
stateDiagram-v2
  [*] --> created
  created --> in_progress: start
  in_progress --> paused: pause
  paused --> in_progress: resume
  in_progress --> completed: complete
  paused --> completed: complete
  created --> cancelled: cancel
  in_progress --> cancelled: cancel
  paused --> cancelled: cancel
  created --> expired: stale
  in_progress --> expired: stale or duration exhausted
  paused --> expired: stale or duration exhausted
```

Validation errors return `400`; invalid transitions, duplicate answers and expired timer operations return `409`; rate limits return `429`; provider/internal errors return generic `500` without retaining partial question sets. AI-generated questions are not evaluation results; no score is produced in Phase 7.

## Phase 10 — Reports and Analytics

All owner endpoints require bearer authentication. Admin analytics requires the `admin` role.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/reports` | Paginated owned reports |
| GET | `/api/v1/reports/:id` | Owned report snapshot |
| GET | `/api/v1/interviews/:id/report` | Report for an owned interview |
| POST | `/api/v1/interviews/:id/report` | Generate or regenerate a report |
| GET | `/api/v1/reports/:id/pdf` | Stream owner-only PDF |
| GET | `/api/v1/reports/:id/compare/:otherId` | Compare two owned attempt reports |
| GET | `/api/v1/reports/attempts` | Attempt history, optional `jobRoleId` |
| GET | `/api/v1/analytics/summary` | Precomputed user analytics summary |
| GET | `/api/v1/analytics/skills` | Per-category/per-skill averages |
| GET | `/api/v1/analytics/communication` | Communication average |
| GET | `/api/v1/analytics/weak-areas` | Areas below the weak threshold |
| GET | `/api/v1/analytics/progress?range=30d|90d|year|all` | Time-filtered progress timeline |
| GET | `/api/v1/analytics/history` | Completed interview history |
| POST | `/api/v1/analytics/rebuild` | Rebuild the current user's aggregates |
| GET | `/api/v1/admin/analytics/overview` | Aggregated anonymous totals; no personal data |

Reports automatically generate after batch evaluation completion. Regeneration creates a new report version while preserving previous report records. Reports reference answer/evaluation IDs by snapshots rather than copying raw answer content.

Report PDF example metadata: overall score, per-category breakdown, strengths, weaknesses, recommendations and the AI-estimate disclaimer.

```json
{"success":true,"message":"Interview report generated","data":{"attemptNumber":2,"snapshot":{"overallScore":74,"perCategory":{"Backend":74}},"scoreType":"ai_estimate","comparison":{"previousReportId":"<ObjectId>","scoreDelta":8,"improvedAreas":["Backend"]},"disclaimer":"AI-generated scores and feedback are estimates, not objectively verified interview results."},"error":null}
```

Unknown or foreign reports return `404`; non-completed reports return `400`; non-admin aggregate access returns `403`. PDF responses use `Content-Type: application/pdf` and private/no-store caching.

```mermaid
flowchart LR
  Eval[Completed evaluation] --> Report[Generate versioned report]
  Report --> Snapshot[Scores, strengths, weaknesses, recommendations]
  Report --> Compare[Previous attempt comparison]
  Report --> Analytics[Update/rebuild user analytics]
  Analytics --> APIs[Summary, skills, progress, weak areas]
```

## Phase 9 — Voice Interview

All voice endpoints require bearer authentication and owner scope.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/interviews/:id/questions/:qid/audio-answer` | Upload multipart field `audio`; queue transcription |
| GET | `/api/v1/interviews/:id/questions/:qid/audio` | Stream or generate question TTS; cache is reused |
| GET | `/api/v1/audio/:id` | Owner-only private audio stream |
| DELETE | `/api/v1/audio/:id` | Soft-delete record and remove private file |
| GET | `/api/v1/transcriptions/:id` | Poll transcription status |
| POST | `/api/v1/transcriptions/:id/retry` | Re-run failed/complete transcription |
| PATCH | `/api/v1/transcriptions/:id` | Correct transcript text; body `{ "text": "..." }` and link to answer |

Example upload:

```http
POST /api/v1/interviews/<id>/questions/<qid>/audio-answer
Authorization: Bearer <access-token>
Content-Type: multipart/form-data

field audio=<wav,mp3,webm,ogg,m4a>
field durationSeconds=42
```

Captured response shape:

```json
{"success":true,"message":"Audio answer queued for transcription","data":{"audioId":"<ObjectId>","transcriptionId":"<ObjectId>","status":"queued","disclaimer":"The transcript is an automated estimate and must not be treated as verified text."},"error":null}
```

Transcription polling:

```json
{"success":true,"message":"Transcription retrieved","data":{"status":"completed","text":"I used an index for frequent queries","language":"en","confidence":0.9,"engine":"stt-http","provider":"local-whisper-http"},"error":null}
```

Validation failures return `400`; foreign or unknown audio/transcription returns `404`; voice-answer lifecycle or wrong mode returns `409`; quota/size limits return `400`. Polling is used for status instead of Socket.IO because it requires no separate socket authentication state and correctly supports retries/offline clients.

## Phase 8 — Answer Evaluation

All endpoints require bearer authentication and ownership of the interview.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/interviews/:id/evaluate` | Start asynchronous batch evaluation for a completed interview |
| GET | `/api/v1/interviews/:id/evaluation/status` | Get batch job status and provider/rubric metadata |
| GET | `/api/v1/interviews/:id/evaluation` | Get overall summary and current per-question evaluations |
| GET | `/api/v1/interviews/:id/questions/:qid/evaluation` | Get current evaluation for one answer |
| POST | `/api/v1/interviews/:id/questions/:qid/evaluate` | Evaluate one answer on demand; optional `provider: "local|cloud"` |
| POST | `/api/v1/interviews/:id/re-evaluate` | Start a versioned re-evaluation; prior records remain; optional provider override |
| GET | `/api/v1/evaluation/rubric` | Get current validated rubric weights and version |

Batch responses use `202` and return a status object. Evaluation completion is not synchronous, so clients poll the status endpoint. Re-evaluation retains old records and marks only the newest record per question as current.

Per-answer success example:

```json
{
  "success": true,
  "message": "Question evaluation completed",
  "data": {
    "evaluation": {
      "criteriaScores": { "technicalAccuracy": 85, "relevance": 80, "communication": 90, "problemSolving": 75, "completeness": 88, "clarity": 92, "keywordRelevance": 67 },
      "criterionSources": { "technicalAccuracy": "ai_estimate", "relevance": "ai_estimate", "communication": "ai_estimate", "problemSolving": "ai_estimate", "completeness": "hybrid", "clarity": "ai_estimate", "keywordRelevance": "rule_based" },
      "deterministicComponents": { "keywordCoverage": 67, "answerLengthScore": 100, "timeTakenScore": 100, "matchedKeywords": ["mongodb", "index"], "missingKeywords": ["query"] },
      "questionScore": 84,
      "scoreType": "ai_estimate",
      "evaluationMetadata": { "provider": "mock-local", "model": "mock-model", "promptVersion": "evaluation-v1", "rubricVersion": "evaluation-rubric-v1" },
      "confidenceNote": "AI-estimated score: confidence varies with provider quality and answer ambiguity.",
      "disclaimer": "AI-generated scores and feedback are estimates, not objectively verified interview results. Deterministic keyword, length and time components are objectively computed by MockMate."
    },
    "duplicate": false
  },
  "error": null
}
```

## Phase 11 — Offline/online mode and synchronization

### Mode reporting and override

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/system/mode` | Public status | Reports configured/effective mode, reachability probe, hysteresis, and DB connection status |
| PUT | `/api/v1/system/mode` | Admin bearer | In `APP_MODE=auto`, set `{"mode":"online"}`, `{"mode":"offline"}`, or `{"mode":"auto"}` to clear the override |

Auto mode performs a bounded MongoDB ping and requires two consecutive successes/failures before switching. An override cannot select an unavailable database.

### Sync endpoints

All sync endpoints require bearer authentication. Records and conflicts are scoped to the authenticated user. Call `POST /api/v1/sync/devices` before pushing operations.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/sync/devices` | Register `{ "deviceId": "stable-device-uuid", "name": "Laptop" }` |
| POST | `/api/v1/sync/push` | Push `{ "operations": [...] }`; batch is capped by `SYNC_PUSH_BATCH_SIZE` and ordered by dependencies |
| GET | `/api/v1/sync/pull?since=<opaque-cursor>` | Pull owner records and tombstones; return `data.cursor` unchanged on the next request |
| GET | `/api/v1/sync/status` | Operation counts grouped by state |
| GET | `/api/v1/sync/conflicts` | List unresolved owner conflicts |
| POST | `/api/v1/sync/conflicts/:id/resolve` | Body `{"resolution":"keep_local|keep_remote|merge","mergedPayload":{...}}` |
| POST | `/api/v1/sync/retry` | Reset failed/dead-letter operations for another attempt |

An operation requires an RFC 4122 UUID `operationId`, `deviceId`, `entityType`, `entityId`, `operationType`, `baseVersion`, and entity-allowlisted payload. Replaying a matching operation id has no duplicate effect; reusing it for different data is rejected. Conflicts are version mismatches, not last-write-wins. `APP_MODE=offline` queues events and does not issue cloud writes.

Resume files and audio are not transferred. The sync receiver currently persists normalized `SyncDocument` rows rather than hydrating existing domain collections. Offline-created account cloud provisioning and exact reuse of all normal API Zod schemas are not complete; see [OFFLINE_ONLINE_ARCHITECTURE.md](./OFFLINE_ONLINE_ARCHITECTURE.md).

A completed interview is required. Non-completed sessions return `409`, unknown/foreign sessions return `404`, malformed AI output and unavailable providers use deterministic fallback, and empty answers receive a rule-based low score. Rubric weights must sum to 100 and are returned in a versioned rubric document.
