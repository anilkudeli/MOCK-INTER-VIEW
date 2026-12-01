# MockMate AI — Testing Guide

## Run tests

```powershell
cd Backend
npm test
npm run test:coverage
npm run lint
npm run verify:api-contract
npm run test:e2e:sync
npm run verify:startup-modes
```

## Test stack

- Vitest for unit, integration and API tests
- Supertest for Express HTTP tests
- mongodb-memory-server for isolated MongoDB tests

## Foundation test areas

- Zod environment validation
- Express app boot and standard response format
- Health liveness/readiness
- 404 and malformed JSON handling
- Zod validation failures
- MongoDB payload sanitization
- Rate limiting
- Pino sensitive-field redaction
- Database retry behavior
- SystemSettings service/repository CRUD

## Test database isolation

Every integration test using mongodb-memory-server must start and stop its own database instance and must never write to production MongoDB.

## Verification gate command

Run the following from `Backend/`:

```powershell
npm ci
npm test
npm run test:coverage
npm run lint
npm run verify:api-contract
npm run test:e2e:sync
npm run verify:startup-modes
npm audit
```

`verify:api-contract` compares all registered route method/path pairs to OpenAPI and requires summaries, unique operation IDs, path-parameter declarations, and success/error response schemas. Runtime `verify:startup-modes` checks the common response envelope for all registered operations in offline mode. These checks do not prove every business-level response/request schema or every resource-ownership policy. `verify:startup-modes` uses isolated MongoDB memory servers and starts the actual backend process in offline, online and auto modes, checking health/readiness and graceful shutdown. `test:e2e:sync` uses independent local/cloud memory MongoDB servers. These tests do not verify real MongoDB, cloud AI, Ollama models, SMTP, or STT/TTS services.

Generate coverage with `npm run test:coverage`. Review the generated `coverage/` summary, line/branch/function coverage, and any untested security controls before release. Coverage output is environment-dependent; do not infer coverage values from a previous run.

The exact 13 Section 8 scenarios cannot be individually labeled until the missing master prompt is restored. Existing offline/sync scenarios are enumerated in `tests/integration/offlineSync.test.js` and the runnable E2E script.

## Not verified in this environment

The following external integrations were not available during verification; mocked/unit/memory-server tests are not evidence of real provider availability:

- **Ollama and a real local model:** install/start Ollama, set `LOCAL_AI_BASE_URL` and `LOCAL_AI_MODEL` in `Backend/.env`, run `ollama pull <configured-model>`, then run `cd Backend; npm run verify:ollama`. Pass evidence is JSON with `"success":true` and a model response.
- **Cloud LLM:** configure `CLOUD_AI_BASE_URL`, `CLOUD_AI_API_KEY`, and `CLOUD_AI_MODEL`, then run `cd Backend; npm run verify:cloud-ai`. Pass evidence is JSON with `"success":true`; do not paste the API key into reports.
- **STT/TTS engines:** run compatible OpenAI-style services at `LOCAL_STT_BASE_URL` / `LOCAL_TTS_BASE_URL` or configured cloud equivalents. Upload a small test file through `POST /api/v1/interviews/{id}/questions/{qid}/audio-answer`, poll `GET /api/v1/transcriptions/{id}`, then test `GET /api/v1/interviews/{id}/questions/{qid}/audio`. Require a completed transcript and valid audio bytes; verify owner-only downloads with a second account.
- **SMTP:** configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_SECURE`, and `EMAIL_FROM`; register a new test account through `POST /api/v1/auth/register`, inspect the delivered verification message, and verify through the returned link/token workflow. Do not treat test-mode mail capture as real delivery.
- **Real MongoDB deployments:** set the corresponding distinct local/cloud URI, start the backend, and check `GET /api/v1/health/ready`, `GET /api/v1/system/mode`, indexes, and backup/restore. Memory-server tests do not verify production network/auth/TLS settings.
- **Docker:** Docker was not installed in this environment. After installing Docker Desktop/Engine, configure the environment files and run the commands in [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md); verify both Compose profiles build and health-check.

## Latest verification snapshot

On Node.js 24.21.0 / npm 11.19.0, `npm ci` completed and reported zero vulnerabilities. The latest full Vitest coverage run passed 23 files and 117 tests: 69.87% statements, 57.68% branches, 73.19% functions, and 75.23% lines. `npm run verify:api-contract` found 124 registered and documented operations, with no route drift, missing summaries/operation IDs/tags/responses/path parameters, or missing success/error response schemas. `npm run verify:startup-modes` passed offline, online, and auto with ready health checks and graceful shutdown; the offline process checked the common envelope for all 124 operations. `npm run test:e2e:sync` passed with three synchronized documents and zero replay duplicates. The robustness test selected `userId_1_createdAt_-1` (40 returned, 40 examined), processed a 50-request burst in 94.19 ms (p95 83 ms), observed 10,285,632 bytes heap delta, and zero open HTTP connections after shutdown. Docker and real external AI/speech/email/cloud integrations remain unverified. These results still cannot be mapped to the unnamed 13 Section 8 scenarios until the original master prompt is restored.
