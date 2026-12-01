# MockMate AI — Troubleshooting

## Environment validation failure

The server exits before listening and reports the invalid variable path. Compare the failing path with `Backend/.env.example`, reset the value, and restart.

## Ollama unavailable

Run:

```powershell
npm run verify:ollama
```

Set `LOCAL_AI_BASE_URL` and `LOCAL_AI_MODEL`. Confirm Ollama is listening, then pull the configured model with Ollama's own model command. If timeout occurs, increase `AI_REQUEST_TIMEOUT_MS` only after checking GPU/CPU and model load. Provider status reports `unhealthy` rather than exposing credentials.

## Cloud AI unavailable

Run:

```powershell
npm run verify:cloud-ai
```

Set `CLOUD_AI_BASE_URL`, `CLOUD_AI_API_KEY`, and `CLOUD_AI_MODEL`. Check that the URL is OpenAI-compatible and that the key has model access. Never add the key to logs or documentation. If cloud fails in online/auto mode, configured Ollama fallback is attempted.

## AI malformed JSON or 429

Malformed JSON is rejected after bounded repair attempts. A 429 provider result is handled according to retry and circuit-breaker policy. Daily/per-user limits can be changed through `AI_PER_USER_DAILY_LIMIT` and `AI_RATE_LIMIT_MAX_REQUESTS`.

## MongoDB unavailable

Check `LOCAL_MONGODB_URI` or `CLOUD_MONGODB_URI`. Confirm MongoDB is listening and that the URI credentials/network rules are valid. The database manager retries with exponential backoff before startup reports a failure.

## Server starts degraded

The readiness endpoint reports database connection state per named connection. A missing AI engine reports `not_configured` until Phase 6; this is intentional in the foundation phase.

## 429 Too Many Requests

The global limiter is active. Change `RATE_LIMIT_WINDOW_MS` or `RATE_LIMIT_MAX_REQUESTS` for intentional test/load configuration, never to weaken production protection.

## CORS rejection

Set `CORS_ORIGINS` to a comma-separated whitelist. Requests from undeclared browser origins are rejected.

## MongoDB memory-server binary issue

Run `npm install` again and ensure the test environment can download or use the configured MongoDB binary. If the binary is unavailable in an isolated network, configure an approved local MongoDB test URI explicitly.

## Sensitive data in logs

Pino redacts password, token, API key and authorization fields. If a new secret field is introduced, add it to the logger redaction paths before using it.

## Voice upload rejected

A `400` audio error usually means unsupported extension/MIME, mismatched magic bytes, oversize file or duration above `MAX_AUDIO_DURATION_SECONDS`. Export a known WAV/MP3 fixture and confirm `ALLOWED_AUDIO_FORMATS` and `ALLOWED_AUDIO_MIME_TYPES` match it. Never rename a file to bypass MIME/magic checks.

## Transcription remains queued or failed

Queued or processing state is normal immediately after upload. Poll `/api/v1/transcriptions/:id`. If it becomes failed, confirm `LOCAL_STT_BASE_URL` or cloud STT settings and that the endpoint accepts multipart `file`. Retry with `POST /api/v1/transcriptions/:id/retry`. In offline mode only local STT is attempted; online tries cloud then local.

## TTS question audio unavailable

Confirm `LOCAL_TTS_BASE_URL` or cloud TTS settings. Local TTS must accept `/v1/audio/speech`, and cloud TTS must accept `/audio/speech`. Check `VOICE_TTS_TIMEOUT_MS`. Question audio cache can be streamed from `/api/v1/audio/:id` after first synthesis.

## Private audio cannot be streamed

The authenticated user must own the audio record. A foreign or deleted id returns `404`. Confirm `UPLOAD_DIRECTORY` has not changed since upload and that the process can read mode `0600` files.

## Audio quota or cleanup

Raise `VOICE_USER_QUOTA_BYTES` only after storage capacity and retention policy review. Retention is controlled by `FILE_RETENTION_DAYS`; old records are soft-deleted and private files removed by the voice cleanup job.

## Offline startup or local login fails

For `APP_MODE=offline`, set `LOCAL_MONGODB_URI` and distinct `LOCAL_JWT_SECRET` plus `LOCAL_JWT_REFRESH_SECRET` values (32+ characters each). No cloud URI, cloud JWT secret, email, cloud AI, or outbound network is required. A cloud-account user cannot log in offline until a successful online login has bootstrapped that account's bcrypt verifier into this device's local user store. A local email collision is deliberately not overwritten.

## Auto mode switches unexpectedly or reports offline

Check `GET /api/v1/system/mode` for both database connection status and recent cloud ping/hysteresis counts. `auto` requires two successful pings to switch online and two failures to switch offline; each ping is bounded by `SYNC_CONNECTIVITY_TIMEOUT_MS`. Confirm `LOCAL_MONGODB_URI` and `CLOUD_MONGODB_URI` point to distinct databases. An admin can use `PUT /api/v1/system/mode` with `{"mode":"auto"}` to clear an override. A mode override cannot revive an unreachable database.

## Sync operations remain pending or failed

Register a device with `POST /api/v1/sync/devices`, inspect `GET /api/v1/sync/status`, and check that `APP_MODE` is not explicitly offline. In auto mode, wait until `/system/mode` reports online after stable probes. Failed items retry with capped exponential backoff; use `POST /api/v1/sync/retry` for an explicit reset. Dead-letter records require manual retry and may fail again until the root cause is fixed.

## Sync conflict or missing pulled record

Use `GET /api/v1/sync/conflicts`; do not attempt to replay a conflicting mutable record with a new base version unless the user has resolved it. Resolve with `POST /api/v1/sync/conflicts/:id/resolve`. Pull cursors are opaque strings returned as `data.cursor`; pass that value unchanged as `since`, not a client wall-clock timestamp. Deletes are returned as tombstones.

## Offline sync/account limitations

Offline-created accounts are not automatically provisioned in the cloud on first synchronization, and synchronized `SyncDocument` records do not yet hydrate the normal interview/profile collections. Resume metadata may be synced but file bytes and audio are not. These are known implementation limits, not database outages; see [OFFLINE_ONLINE_ARCHITECTURE.md](./OFFLINE_ONLINE_ARCHITECTURE.md).
