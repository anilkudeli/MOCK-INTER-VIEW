# MockMate AI — Backend Architecture

## 1. Project analysis summary

The repository is currently a scaffold-only workspace. The first commit contains only `CLAUDE.md` files for the root and the Backend, Frontend, and ai-service directories. No Node.js package manifest, source code, server entry point, route, model, middleware, configuration file, test suite, `.env` file, or README exists.

- Existing code that can be reused: **none**.
- Existing dependencies/scripts: **none**.
- Existing server: **none**.
- Existing database integration: **none**.
- Existing tests: **none**.
- Existing README: **none**.
- Boot status: **cannot boot** because no `package.json` or entry point exists.
- `docs/MASTER_PROMPT.md`: **missing** in the workspace. This document is reconstructed from the supplied Phase 1 instructions and `MockMate_Phase_Prompts.md` in the Downloads folder.

No feature code will be implemented in this phase. The empty Backend, ai-service, and docs locations provide natural implementation roots, but later phases should create one MERN backend package under `Backend/` rather than duplicate services.

## 2. Target backend package

```text
Backend/
├── package.json
├── .env.example
├── server.js
├── src/
│   ├── app.js
│   ├── config/
│   │   ├── env.js
│   │   ├── database.js
│   │   ├── redis.js
│   │   ├── jwt.js
│   │   └── logger.js
│   ├── constants/
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── user.controller.js
│   │   ├── resume.controller.js
│   │   ├── jobRole.controller.js
│   │   ├── interview.controller.js
│   │   ├── evaluation.controller.js
│   │   ├── voice.controller.js
│   │   ├── report.controller.js
│   │   ├── analytics.controller.js
│   │   ├── sync.controller.js
│   │   └── ai.controller.js
│   ├── routes/
│   │   ├── index.js
│   │   ├── auth.routes.js
│   │   ├── user.routes.js
│   │   ├── resume.routes.js
│   │   ├── jobRole.routes.js
│   │   ├── interview.routes.js
│   │   ├── evaluation.routes.js
│   │   ├── voice.routes.js
│   │   ├── report.routes.js
│   │   ├── analytics.routes.js
│   │   ├── sync.routes.js
│   │   ├── ai.routes.js
│   │   └── system.routes.js
│   ├── models/
│   │   ├── User.js
│   │   ├── RefreshToken.js
│   │   ├── Skill.js
│   │   ├── JobRole.js
│   │   ├── Resume.js
│   │   ├── InterviewSession.js
│   │   ├── InterviewQuestion.js
│   │   ├── InterviewAnswer.js
│   │   ├── InterviewEvaluation.js
│   │   ├── VoiceAsset.js
│   │   ├── Transcription.js
│   │   ├── Notification.js
│   │   ├── AuditLog.js
│   │   └── OfflineSyncOperation.js
│   ├── repositories/
│   │   ├── base.repository.js
│   │   └── <domain>.repository.js
│   ├── services/
│   │   ├── auth.service.js
│   │   ├── user.service.js
│   │   ├── resume.service.js
│   │   ├── interview.service.js
│   │   ├── evaluation.service.js
│   │   ├── voice.service.js
│   │   ├── report.service.js
│   │   ├── analytics.service.js
│   │   ├── sync.service.js
│   │   └── ai.service.js
│   ├── validators/
│   │   ├── auth.schema.js
│   │   ├── user.schema.js
│   │   ├── resume.schema.js
│   │   ├── interview.schema.js
│   │   ├── evaluation.schema.js
│   │   ├── voice.schema.js
│   │   └── sync.schema.js
│   ├── middleware/
│   │   ├── authenticate.js
│   │   ├── authorize.js
│   │   ├── validate.js
│   │   ├── ownership.js
│   │   ├── errorHandler.js
│   │   ├── notFound.js
│   │   └── rateLimit.js
│   ├── integrations/
│   │   ├── ai/
│   │   │   ├── aiProvider.interface.js
│   │   │   ├── ollama.provider.js
│   │   │   ├── cloud.provider.js
│   │   │   └── providerRegistry.js
│   │   ├── stt/
│   │   ├── tts/
│   │   └── email/
│   ├── jobs/
│   │   ├── interviewExpiry.job.js
│   │   ├── sync.job.js
│   │   ├── evaluation.job.js
│   │   └── cleanup.job.js
│   ├── utils/
│   │   ├── apiResponse.js
│   │   ├── apiError.js
│   │   ├── asyncHandler.js
│   │   ├── pagination.js
│   │   ├── fileValidation.js
│   │   ├── operationId.js
│   │   └── crypto.js
│   └── docs/
│       └── swagger.js
├── tests/
│   ├── setup/
│   ├── unit/
│   ├── integration/
│   ├── api/
│   ├── fixtures/
│   └── scripts/
└── docs/
```

A separate `ai-service/` folder will not be used for duplicate APIs. It may later contain provider helpers or scripts if that separation is necessary, but the REST backend and provider integration will remain in `Backend/`.

## 3. Request flow and responsibilities

```text
HTTP request
  -> Express route
  -> Zod validator middleware
  -> authenticate/authorize/ownership middleware
  -> controller
  -> service (business rules and orchestration)
  -> repository (query policy and connection selection)
  -> Mongoose model
  -> MongoDB
  -> service/result
  -> controller
  -> consistent API response
```

- **Route**: endpoint, HTTP method, middleware composition only.
- **Validator**: Zod input/output boundary validation and path/query sanitization.
- **Controller**: extracts validated input, invokes one service, maps result to HTTP response.
- **Service**: state machines, domain rules, provider orchestration, idempotency, authorization decisions not represented by middleware.
- **Repository**: CRUD/query abstraction, owner scoping, local/cloud connection selection, soft-delete handling.
- **Model**: Mongoose schema, indexes, timestamps, instance hooks; no HTTP concerns.
- **Middleware**: cross-cutting authentication, validation, ownership, errors, rate limits, audit context.
- **Job**: scheduled or queue-like work, with no HTTP or route dependencies.

Every response follows:

```json
{"success":true,"message":"","data":{},"error":null}
```

Errors use:

```json
{"success":false,"message":"","data":null,"error":{"code":"","details":[]}}
```

## 4. Module-to-folder mapping

| Module | Primary folders | Responsibilities |
|---|---|---|
| 1 Authentication and sessions | auth routes/controller/service, models User/RefreshToken/AuditLog/Notification | registration, login, JWT lifecycle, verification, password reset, RBAC |
| 2 User management | user routes/controller/service/repository, User | profile, skills, education, work experience, preferences, admin actions |
| 3 Resume management | resume routes/controller/service, Resume, integrations/parser | PDF/DOCX upload, validation, extraction, primary resume |
| 4 Job roles | jobRole routes/controller/service, JobRole | seed roles, custom roles, experience levels, role lookup |
| 5 Interview management | interview routes/controller/service/repository, Session/Question/Answer | lifecycle, timers, question flow, idempotent answers |
| 6 AI provider engine | integrations/ai, ai service/controller/routes, prompt templates | Ollama/cloud adapters, routing, structured output, evaluation generation |
| 7 Answer evaluation | evaluation routes/controller/service, InterviewEvaluation | rubric, AI estimates, deterministic keyword/rule scoring, batch evaluation |
| 8 Voice interviews | voice routes/controller/service, VoiceAsset/Transcription | STT, TTS, private audio storage, transcript linkage |
| 9 Interview reports | report service/controller/routes | session report, scoring summary, export-ready payload |
| 10 Analytics | analytics service/controller/routes | practice trends, category performance, recommendations, dashboard aggregates |
| 11 Offline/online sync | sync routes/controller/service/repository, OfflineSyncOperation | mode, dual DB, offline auth, push/pull, conflict/retry/outbox |

## 5. Dual-mode design

```mermaid
flowchart LR
  Client --> API[Express API v1]
  API --> MR{APP_MODE}
  MR -->|offline| LM[Local MongoDB]
  MR -->|offline| LA[Ollama/local STT/TTS]
  MR -->|online| CM[Cloud MongoDB]
  MR -->|online| CA[Cloud LLM/STT/TTS]
  MR -->|auto| DM[Connected provider and DB selection]
  LM <-->|Sync push/pull + validated operations| CM
  LM <-.->|Offline tokens| AK[Local JWT issuer]
  CM <-.->|Credential sync after online login| AK
```

- **Online**: cloud MongoDB primary, cloud AI primary, local provider fallback only where explicitly configured.
- **Offline**: local MongoDB only, Ollama and local STT/TTS only. Cloud MongoDB, cloud AI, SMTP, and cloud reachability must not be required.
- **Auto**: real connectivity and provider-health checks select online or offline, with hysteresis and a manual override. No controller or service branches on mode; repositories and provider registry resolve implementations.
- **Local auth**: local users and bcrypt hashes remain in local MongoDB; access and refresh tokens use a distinct local issuer/audience and local secrets. Cloud-unknown users require an online credential sync or account registration path. Collisions are surfaced during sync rather than silently merged.
- **Sync**: local writes create an immutable outbox operation in the same database transaction or, on a standalone MongoDB, atomically in the same application write step. The sync job pushes dependency-ordered operations and pulls cursored cloud changes. Tombstones handle deletes.

## 6. Technology decisions

- **Zod**: chosen over Joi because ESM-friendly schemas can validate, parse, and transform request data, and the same schemas can validate AI and sync JSON.
- **Pino**: chosen over Winston for low-overhead structured JSON logs, child loggers, and redaction support.
- **Vitest**: chosen over Jest for fast ESM support and straightforward Vite-compatible mocking. Supertest is used for HTTP integration/API tests.
- **PDF**: `pdf-parse` or a maintained equivalent; scanned PDFs return an explicit no-extractable-text status.
- **DOCX**: `mammoth` for text extraction.
- **Local STT**: primary candidate `faster-whisper` behind a local HTTP service for process isolation. `whisper.cpp` or Vosk are alternatives if binary/environment constraints favor them.
- **Cloud STT**: provider adapter configured by environment; no SDK-specific provider is selected yet.
- **Local TTS**: Piper as the preferred default due to offline, configurable voice models. OS speech engines may be retained as optional fallbacks.
- **Cloud TTS**: provider adapter configured by environment.
- **MongoDB**: local and cloud connections use separate configuration variables and separate connection instances. Tests use mongodb-memory-server where real MongoDB is unavailable.
- **Redis**: optional; MongoDB may support phase-one rate limiting/outbox where Redis is unavailable, while distributed deployments can add Redis later.

## 7. 14-collection data model overview

The initial 14 collections are consolidated for stable architecture. Education, work experience, and career preferences are embedded in `User` rather than creating duplicate collections. `SyncDevice` and `SyncConflict` are represented by fields on `OfflineSyncOperation` until their phase-specific complexity justifies separate collections.

| Collection | Purpose | Key relationships |
|---|---|---|
| users | account/profile, embedded education, experience, preferences | 1:N refresh tokens/resumes/sessions/audit events |
| refresh_tokens | rotation and session revocation | N:1 users |
| skills | normalized skill catalog | references from users and resumes |
| job_roles | global and custom roles | createdBy user; defaultSkills Skill refs |
| resumes | private resume metadata and parsed text | N:1 users |
| interview_sessions | server-authoritative interview lifecycle | N:1 users/jobRoles/resumes; 1:N questions/answers/evaluations |
| interview_questions | persisted generated questions | N:1 sessions, optional parent question |
| interview_answers | submitted answers/transcript text | N:1 sessions/questions/users |
| interview_evaluations | per-answer and overall AI/rule estimates | N:1 sessions/questions/answers/users |
| voice_assets | private audio references | N:1 users/sessions/questions; 1:1 transcription optional |
| transcriptions | STT result data | 1:1 voice asset, linked answer |
| notifications | security/user notifications | N:1 users |
| audit_logs | immutable-ish security trail | N:1 actors/users |
| offline_sync_operations | local outbox and conflict/retry state | N:1 users, references entityType/entityId |

## 8. Entity relationship diagram

```mermaid
erDiagram
  USER ||--o{ REFRESH_TOKEN : has
  USER ||--o{ RESUME : owns
  USER ||--o{ INTERVIEW_SESSION : starts
  USER ||--o{ SKILL : selects
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ AUDIT_LOG : generates
  USER ||--o{ VOICE_ASSET : owns
  USER ||--o{ OFFLINE_SYNC_OPERATION : creates

  SKILL ||--o{ JOB_ROLE : defaults
  JOB_ROLE ||--o{ INTERVIEW_SESSION : configures
  RESUME o|--o{ INTERVIEW_SESSION : used_by

  INTERVIEW_SESSION ||--|{ INTERVIEW_QUESTION : contains
  INTERVIEW_SESSION ||--|{ INTERVIEW_ANSWER : receives
  INTERVIEW_SESSION ||--o{ INTERVIEW_EVALUATION : summarized_by
  INTERVIEW_QUESTION o|--o{ INTERVIEW_ANSWER : answered_by
  INTERVIEW_QUESTION o|--o{ INTERVIEW_EVALUATION : evaluated_by
  INTERVIEW_ANSWER o|--o| INTERVIEW_EVALUATION : evaluated_by

  INTERVIEW_QUESTION o|--o{ VOICE_ASSET : has_audio
  INTERVIEW_ANSWER o|--o| VOICE_ASSET : has_recording
  VOICE_ASSET o|--o| TRANSCRIPTION : transcribed_by
  INTERVIEW_ANSWER o|--o| TRANSCRIPTION : uses

  OFFLINE_SYNC_OPERATION o|--|| INTERVIEW_SESSION : may_reference
  OFFLINE_SYNC_OPERATION o|--|| INTERVIEW_QUESTION : may_reference
  OFFLINE_SYNC_OPERATION o|--|| INTERVIEW_ANSWER : may_reference
  OFFLINE_SYNC_OPERATION o|--|| INTERVIEW_EVALUATION : may_reference
  OFFLINE_SYNC_OPERATION o|--|| RESUME : may_reference

  USER {
    ObjectId _id
    string email
    string passwordHash
    string role
    string status
    object careerPreferences
    object[] education
    object[] workExperience
  }
  REFRESH_TOKEN {
    ObjectId _id
    ObjectId userId
    string tokenHash
    string familyId
    datetime expiresAt
  }
  INTERVIEW_SESSION {
    ObjectId _id
    string clientId
    ObjectId userId
    string status
    number version
    datetime updatedAt
  }
  INTERVIEW_QUESTION {
    ObjectId _id
    ObjectId sessionId
    number order
  }
  INTERVIEW_ANSWER {
    ObjectId _id
    ObjectId sessionId
    ObjectId questionId
    number attemptNumber
  }
  INTERVIEW_EVALUATION {
    ObjectId _id
    ObjectId answerId
    string scoreType
  }
  OFFLINE_SYNC_OPERATION {
    string operationId
    ObjectId userId
    string entityType
    string entityId
    string status
  }
```

## 9. API surface overview (planned names only)

### System and health
- `GET /health/live`
- `GET /health/ready`
- `GET /api/v1/system/mode`
- `PATCH /api/v1/system/mode`
- `GET /api/v1/ai/status`
- `POST /api/v1/ai/test`

### Module 1 — Authentication
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `POST /api/v1/auth/logout-all`
- `POST /api/v1/auth/refresh-token`
- `POST /api/v1/auth/forgot-password`
- `POST /api/v1/auth/reset-password`
- `POST /api/v1/auth/change-password`
- `GET /api/v1/auth/verify-email/:token`
- `POST /api/v1/auth/resend-verification`
- `GET /api/v1/auth/me`
- `PATCH /api/v1/auth/me`
- `DELETE /api/v1/auth/me`
- `GET /api/v1/auth/sessions`
- `DELETE /api/v1/auth/sessions/:id`

### Module 2 — Users
- `GET /api/v1/users/me/interviews`
- `GET /api/v1/users/me/profile`
- `PATCH /api/v1/users/me/profile`
- user skill CRUD endpoints
- education CRUD endpoints
- work-experience CRUD endpoints
- career-preferences endpoints
- target-role endpoints
- admin user list/get/suspend/activate/change-role/soft-delete endpoints

### Module 3 — Resumes
- `POST /api/v1/resumes`
- `GET /api/v1/resumes`
- `GET /api/v1/resumes/:id`
- `GET /api/v1/resumes/:id/download`
- `PUT /api/v1/resumes/:id`
- `PATCH /api/v1/resumes/:id/primary`
- `DELETE /api/v1/resumes/:id`
- `POST /api/v1/resumes/:id/reparse`
- resume-to-interview question generation endpoint, only after the AI engine exists

### Module 4 — Job roles
- `GET /api/v1/job-roles`
- `GET /api/v1/job-roles/:id`
- custom-role create/update/delete endpoints
- admin global-role management endpoints
- `GET /api/v1/job-roles/experience-levels`

### Module 5 — Interviews
- interview create/history/get/delete endpoints
- start/pause/resume/complete/cancel endpoints
- question generation/list/next/follow-up endpoints
- answer submit/list/progress endpoints

### Module 6 — AI provider
- provider status and test endpoints

## Phase 7 — Interview Management implementation

The Phase 4 `InterviewSession` contract is extended in place; there is no duplicate session model. `InterviewQuestion` and `InterviewAnswer` are connection-aware model factories. Authenticated interview routes flow through `InterviewController`, `InterviewService`, and `InterviewRepository`; question and follow-up generation reuse the Phase 6 AI service/provider registry.

The service owns lifecycle transition rules, timer accounting, user scoping, session/question/answer checks, pagination and progress. The repository applies conditional state updates and unique operation/question indexes. Question generation takes a short lock; on persistence failure, inserted questions are removed and the lock is released. Concurrent answer requests are single-winner due to the unique question/attempt index, while repeated operation IDs return the original answer.

Elapsed seconds are accumulated at pause/completion and combined with the current server-side run interval. The scheduled expiry job marks duration-exhausted or inactive sessions `expired`, using `INTERVIEW_STALE_MINUTES` for stale activity. Completion does not generate scores; it only leaves the session ready for Phase 8 evaluation.
- provider-backed question/follow-up/evaluation operations consumed by domain modules

### Module 7 — Evaluation
- batch evaluation start/status/results endpoints
- per-answer evaluation and re-evaluation endpoints
- rubric endpoint

### Module 8 — Voice
- private audio-answer upload and retrieval endpoints
- TTS question-audio endpoint
- transcription status/result endpoints
- audio delete and re-record endpoints

### Module 9 — Reports
- per-interview report endpoints
- report status/export endpoints

### Module 10 — Analytics
- dashboard/summary endpoints
- trends/category-performance/recommended-topics endpoints

### Module 11 — Sync
- `POST /api/v1/sync/push`
- `GET /api/v1/sync/pull`
- `GET /api/v1/sync/status`
- `GET /api/v1/sync/conflicts`
- `POST /api/v1/sync/conflicts/:id/resolve`
- `POST /api/v1/sync/retry`
- device-registration endpoints

## 10. Phase 2 foundation implementation

The foundation package is in `Backend/` and uses ES Modules.

- `server.js` handles listener startup and shutdown; `src/app.js` is a testable Express factory.
- `src/config/env.js` validates startup configuration with Zod and fails fast.
- `src/config/database.js` owns separate Mongoose connections named `local` and `cloud`; models are registered by connection using model factories.
- `src/app.js` applies Helmet, origin whitelist CORS, compression, body limits, compatibility-safe Mongo payload sanitization, request IDs, global rate limiting, Swagger, centralized errors and 404 handling.
- Pino performs structured logging and redaction. `src/utils/auditLog.js` provides an audit entry contract, to be persisted in Phase 3.
- `/api/v1/health` and `/api/v1/health/ready` provide real liveness/readiness information. AI readiness remains `not_configured` until the provider engine is implemented.
- SystemSettings is implemented with a connection-aware Mongoose model, repository and service.

## 11. Phase 3 authentication implementation

- Four connection-aware auth models are implemented: User, RefreshToken, Notification and AuditLog.
- Passwords are hashed with bcrypt; refresh JWTs are stored only as SHA-256 hashes.
- Authentication, authorization and ownership middleware are available for later modules.
- Auth is separated into routes, controller, service, repository and integrations/token/email layers.
- Auth routes use dedicated rate limiting and Zod validation.
- Local/offline authentication remains deferred to Phase 11.

## 12. Phase 6 AI provider implementation

- Ollama and OpenAI-compatible providers implement the same interface.
- The registry selects local-only, cloud-primary/local-fallback or auto providers based on mode and health.
- Retries, timeouts, circuit breakers and provider/model metadata are included.
- Prompt templates are versioned files. Zod validates structured model output.
- Resume parsing uses deterministic fallback and optionally uses AI enrichment with the provider engine.
- AI status/test routes are protected and API keys remain redacted.

## 13. Phase 5 job-role and resume implementation

- JobRole provides seeded global roles and owner-created custom roles. Target-role slugs are reconciled with active JobRole records.
- Resumes use private disk storage, random filenames and SHA-256 checksums.
- PDF extraction uses pdf-parse; DOCX extraction uses mammoth.
- A deterministic catalog-first extractor supplies skills and basic education/experience/contact fields; extracted fields carry an inaccurate-data note.
- AI resume enrichment is a provider hook only and remains disabled until Phase 6.
- Upload validation covers extension, MIME, magic bytes, size and path safety. Orphan cleanup is scheduled as a job.

## 13. Phase 4 user-management implementation

- The existing `User` collection is extended for profile, embedded education/work experience, career preferences and sync-ready subdocuments.
- A separate `Skill` collection is the shared normalized catalog. User entries reference Skill ObjectIds.
- Target role slugs are stored without a duplicate role collection until Phase 5 implements the JobRole model and validates slugs against it.
- Pagination utilities are reusable for later domain history/list APIs.
- Admin routes use authenticate plus `authorize('admin')`; sensitive user password fields are excluded from admin responses.
- User subresources are owner-scoped. Admin status/role/delete operations audit actor, action, resource, IP and outcome.

## 13. Non-negotiable cross-cutting rules

- JavaScript ES Modules only; use `import`/`export` consistently.
- REST under `/api/v1` except health routes.
- Zod is the only request and AI/sync payload validation library.
- Pino is the structured logger.
- Vitest + Supertest are the test stack.
- No secret, model name, provider URL, or password is committed or returned.
- PII is excluded from logs and API error details.
- AI output is labelled as an estimate with provider/model/prompt/rubric metadata where applicable.
