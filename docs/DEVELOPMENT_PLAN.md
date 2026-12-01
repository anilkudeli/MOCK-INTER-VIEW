# MockMate AI — Backend Development Plan

## Development phases

### Phase 1 — Existing project analysis and architecture
**Output:** repository analysis, target architecture, data model, API overview, environment and phase plan.  
**Depends on:** none.  
**Status:** current.

### Phase 2 — Foundation
**Scope:** ES Module scaffold, Zod environment validation, MongoDB connections, Pino, centralized response/error handling, health routes, Swagger, test setup.  
**Depends on:** Phase 1.

### Phase 3 — Authentication and security core
**Scope:** User, refresh/session, notification, audit models; JWT, lockout, password reset, verification, RBAC, auth middleware, secure email transport.  
**Depends on:** Phase 2.

### Phase 4 — User management
**Scope:** profiles, skills, education, work experience, career preferences, target roles, interview history, admin user operations.  
**Depends on:** Phase 3.

### Phase 5 — Job roles and resume management
**Scope:** role seed/catalog/custom roles, PDF/DOCX upload, secure storage, parsing, skill extraction, primary resume.  
**Depends on:** Phases 2–4.

### Phase 6 — AI provider engine
**Scope:** Ollama/cloud provider interfaces, provider registry, mode strategy, circuit breakers, prompt templates, Zod structured output, health/test endpoints.  
**Depends on:** Phases 2–3 and the architecture contracts in Phase 5.

### Phase 7 — Interview management
**Scope:** session/question/answer models, state machine, timers, question generation/follow-up, idempotency, expiry, ownership.  
**Depends on:** Phases 3–6.

### Phase 8 — Answer evaluation
**Scope:** rubric, deterministic scoring, AI estimates, per-answer/batch evaluation, overall evaluation, evaluation jobs and labels.  
**Depends on:** Phases 6–7.

### Phase 9 — Voice interview backend
**Scope:** private audio upload, STT, TTS, transcripts, per-question voice flow, cleanup and retention.  
**Depends on:** Phases 5–8.

### Phase 10 — Reports and analytics
**Scope:** report generation, interview summaries, trends, category performance, recommendations, dashboard aggregates.  
**Depends on:** Phases 7–9.

### Phase 11 — Offline/online sync
**Scope:** local/cloud DB wiring, local auth, stable IDs, outbox operations, push/pull, conflicts, retry/dead-letter, file policy, device registration.  
**Depends on:** all preceding domain phases and provider/AI contracts.

### Phase 12 — Hardening and delivery
**Scope:** requirements traceability, security review, full tests, coverage, load/operability, final 12 documents, Swagger completion, deployment scripts.  
**Depends on:** Phases 1–11.

## Dependency graph

```mermaid
flowchart LR
  P1[1 Architecture] --> P2[2 Foundation]
  P2 --> P3[3 Authentication]
  P3 --> P4[4 Users]
  P2 --> P5A[5 Job roles/resumes]
  P4 --> P5A
  P2 --> P6[6 AI engine]
  P3 --> P6
  P5A --> P6
  P6 --> P7[7 Interviews]
  P5A --> P7
  P7 --> P8[8 Evaluation]
  P6 --> P8
  P7 --> P9[9 Voice]
  P8 --> P9
  P7 --> P10[10 Reports/analytics]
  P8 --> P10
  P9 --> P10
  P10 --> P11[11 Sync]
  P11 --> P12[12 Hardening]
```

## Major risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Offline authentication and credential sync | Account takeover, cross-device trust mistakes | Distinct local issuer/audience, local secrets, bcrypt verification, short offline lifetime, online credential bootstrap, reuse detection, collision review, never log hashes/tokens |
| Sync conflict and clock skew | Data loss or overwritten answers/evaluations | Client stable IDs, per-record versions, server-trusted timestamps, append-only answer policy, conflict records, manual resolution endpoint, idempotent operations |
| Ollama unavailable or slow | Offline AI requests fail or time out | Health checks, circuit breakers, bounded retries, explicit clean errors, model preflight script, deterministic fallback where appropriate |
| Cloud AI outage | Online-only interviews fail | Local fallback in online/auto mode if configured; same provider interface; usage/rate limits |
| Offline STT/TTS unavailable | Voice flow stalls | Adapter health checks, provider fallback, polling, honest status, text-only fallback for STT when configured |
| Standalone MongoDB transactions | Outbox write cannot be atomic with replica transactions | Use an atomic outbox write step or require a replica set where transactions are needed; document the exact guarantee and recovery |
| File/PII retention | Sensitive audio/resume leakage | Private storage, no public static route, random names, ownership checks, checksum, quota, retention/cleanup job |
| Malformed AI JSON | Unsafe or partial interview/evaluation data | Zod schemas, repair attempts, strict output length, max retry count, clean provider error |
| No cloud/LLM credentials in environment | Integration cannot be verified | Mocked provider tests and memory MongoDB verification; provide exact local verification scripts for later phases |

## Required cross-phase verification

- all imports and exports boot successfully
- Zod validates every body/query/params boundary
- every API uses the common success/error response contract
- ownership and RBAC are tested for user A vs user B
- MongoDB indexes and soft-delete behavior are documented
- AI scores are labelled `ai_estimate` or `rule_based` and include limitations
- sync writes never touch cloud MongoDB in offline mode
- no secret, raw token, password hash, or provider key appears in logs/responses
- API request/response examples are captured from real test runs

## Missing information and Phase 1 assumptions

| Item | Missing information | Default assumption |
|---|---|---|
| Operating OS | Exact target devices/servers | Windows development for Phase 1; Linux-compatible Node scripts; container instructions later |
| Node.js version | Pin required by user | Node.js 24.x in this environment; Phase 2 will set a version range/package engine and add `.nvmrc` if appropriate |
| MongoDB | Local instance, Atlas, or no instance | local MongoDB plus separate cloud URI, verified via mongodb-memory-server until real databases are available |
| Ollama | Installed/model availability | not assumed; mocked provider tests; real Ollama verification deferred to Phase 6 |
| Cloud LLM | Preferred provider | OpenAI-compatible HTTPS adapter with environment-provided base URL/key/model; vendor selection remains configurable |
| Email provider | SMTP/provider choice | configurable SMTP; development/test transport captures messages instead of pretending delivery |
| STT | Preferred engine/license constraints | faster-whisper behind a local HTTP service first, with provider abstraction |
| TTS | Preferred engine/license constraints | Piper first, with provider abstraction |
| PDF/DOCX parser | Dependency policy | pdf-parse + mammoth |
| File storage | Object storage preference | private local disk first; cloud object-storage adapter deferred if requirements demand it |

## Immediate Phase 2 prerequisites

- `docs/MASTER_PROMPT.md` should be restored in the repository for later phases to re-read verbatim.
- Confirm whether Node 24.x is acceptable or a Node LTS version should be pinned.
- Confirm MongoDB deployment strategy (local, Atlas, self-hosted, or replica set).
- Confirm cloud LLM provider and whether an OpenAI-compatible API is acceptable.
- Confirm Ollama model preference and whether Ollama is already installed.
- Confirm SMTP/email provider and TTS/STT engine constraints.
