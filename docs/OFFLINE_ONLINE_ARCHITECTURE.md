# Offline/Online Architecture (Phase 11)

## Operating modes and data boundaries

`APP_MODE` accepts `online`, `offline`, or `auto`. Explicit `offline` uses only the local MongoDB connection and local AI/STT/TTS providers; it does not require a cloud URI, a cloud token, email, cloud AI, or cloud reachability. Explicit `online` uses the cloud database and prefers cloud AI/speech providers, with local provider fallback where configured.

In `auto`, the app connects to each explicitly configured MongoDB independently. Cloud reachability is checked with MongoDB `admin().ping()` and a timeout from `SYNC_CONNECTIVITY_TIMEOUT_MS`. If the cloud connection is disconnected, the monitor attempts to reconnect using its configured URI before probing. Two consecutive successful probes are required to switch online; two failures are required to switch offline. The monitor polls every 10 seconds. Until the first stable cloud result, it prefers local storage when available. `/api/v1/system/mode` reports configured/effective mode, last probe, hysteresis counters, and connection state. An authenticated admin can set or clear a runtime override with `PUT /api/v1/system/mode`; overrides are allowed only for `APP_MODE=auto` and cannot select a disconnected database.

The app's repositories retain their existing model interfaces. A model facade dispatches each query to the connection selected by the effective mode. The local and cloud URI settings are never merged: in `auto`, a legacy `MONGODB_URI` is used as the local URI only when no cloud URI was provided. Configure distinct `LOCAL_MONGODB_URI` and `CLOUD_MONGODB_URI` for actual synchronization.

```mermaid
flowchart LR
  API[Controllers and services] --> Repos[Existing repositories]
  Repos --> Facade[Mode-aware Mongoose model facade]
  Facade -->|offline| Local[(Local MongoDB)]
  Facade -->|online| Cloud[(Cloud MongoDB)]
  Local --> Outbox[Embedded per-record outbox]
  Outbox --> Queue[OfflineSyncOperations]
  Queue -->|stable cloud reachability| Sync[Sync engine]
  Sync --> CloudRecords[(Cloud SyncDocument records)]
  AI[AI/STT/TTS registries] -->|offline| LocalEngines[Local Ollama/STT/TTS]
  AI -->|online| CloudEngines[Cloud providers, local fallback]
```

`APP_MODE=offline` never probes or connects to cloud. In `auto`, a successful cloud probe is not equivalent to cloud AI availability; provider calls have independent timeouts and health checks.

## Authentication boundaries

- Cloud JWTs use `JWT_SECRET`/`JWT_REFRESH_SECRET`, `JWT_ISSUER`, and `JWT_AUDIENCE`.
- Local access JWTs use `LOCAL_JWT_SECRET` and local refresh JWTs use `LOCAL_JWT_REFRESH_SECRET`; both use `LOCAL_JWT_ISSUER` and `LOCAL_JWT_AUDIENCE`. They carry distinct token types, a `store` claim, and the account token version. Middleware rejects cross-store/type tokens and revoked versions.
- Local access tokens are capped at 24 hours; local refresh tokens are capped at seven days and use `OFFLINE_REFRESH_TTL_SECONDS`.
- Offline registration writes a bcrypt hash only to the local User collection and does not send email or require email verification.
- After a successful online password login, the backend best-effort copies the existing bcrypt hash and user id into the local User collection. It never copies the raw password or returns the hash. A local email collision with a different local identity is logged and not overwritten.
- A cloud-account user who has never logged in on this device has no local bcrypt credential and cannot log in offline.

### Security trade-offs

The local database and `LOCAL_JWT_SECRET` are within the device's trust boundary. Device compromise exposes cached profile data and the cached bcrypt verifier; offline account revocation cannot be learned until synchronization resumes. Short token lifetimes, local lockout, bcrypt, and issuer/audience separation reduce but do not remove this risk. Protect the local MongoDB volume and `.env` file with OS account permissions and full-disk encryption. Do not copy the local JWT secret between devices.

## Entity policy

| Entity | Sync behavior | Conflict policy |
|---|---|---|
| Interview sessions | Versioned record with tombstones | Version mismatch creates a conflict |
| Questions | Versioned; ordered after parent session | Version mismatch creates a conflict |
| Answers | Append-only by stable entity id | Existing different content is never overwritten; conflict is recorded |
| Evaluations and reports | Versioned snapshots | Version mismatch creates a conflict; analytics are recomputed |
| Resume metadata | Metadata/checksum only; no resume bytes | Version mismatch creates a conflict |
| User profile | Allowlisted profile fields only; credential fields excluded | Version mismatch creates a conflict |
| Analytics | Not synchronized; rebuilt from sessions/evaluations/reports | Not applicable |
| Refresh tokens, local secrets, settings, audio | Never synchronized | Not applicable |

Resume/audio file bytes are intentionally not synced in this phase. Resume metadata includes a SHA-256 checksum so a future file-transfer adapter can verify content; metadata-only sync does not claim that a file exists on another device. Audio files and cached TTS are device-local.

## Standalone MongoDB guarantee

MongoDB transactions are not assumed and are not required. Sync-enabled domain schemas embed a `syncOutbox` event in the same MongoDB document update as `save`, `findOneAndUpdate`, or `updateOne`; this is atomic on a standalone server. A recovery/materialization job copies embedded events into `OfflineSyncOperations` using a unique `operationId`, then removes the embedded copy. A crash before materialization leaves the embedded event; a crash after materialization is harmless because materialization is idempotent.

This guarantee does not cover `updateMany`, direct collection writes, or hard deletes; sync-enabled repositories must use the supported model write paths and soft-delete tombstones. Model-level `clientId` values are stable UUIDs and the outbox indexes them uniquely; a separate local/cloud Mongo `_id` mapping table and full cloud-domain hydration are not yet implemented.

## Implemented sync endpoints

All `/sync` endpoints require a bearer token. Payloads are size-limited, field-allowlisted, stripped of credentials, and scoped by `req.user.id`. See [SYNC_ENGINE.md](./SYNC_ENGINE.md), [API_DOCUMENTATION.md](./API_DOCUMENTATION.md), and Swagger at `/api/docs`.

## Known Phase 11 limitations

1. The sync receiver persists versioned records in a normalized `SyncDocument` collection. It does not yet materialize those records into the existing cloud domain collections used by interview/profile controllers; cross-device UI data convergence is therefore incomplete.
2. The model-level stable `clientId` exists, but stable-ID-to-local/cloud-Mongo-`_id` mapping and reference translation (session/question/answer/resume/job-role relationships) are not implemented.
3. Online-login credential bootstrap is implemented, but offline-created accounts are not automatically registered in the cloud on first sync. Email collision detection/consent resolution for that account-creation flow remains unimplemented.
4. The operation payloads use sync-specific allowlists, not the exact same Zod schemas as each normal domain API. Domain-model server-side revalidation and conflict endpoints exist at the normalized sync-record boundary, but end-to-end reuse of every API validator remains.
5. Cloud sync is currently performed through the configured cloud Mongo connection from this backend; the remote HTTP `/sync` transport, TLS pinning, and cross-deployment device credential exchange are not implemented.
6. File synchronization is metadata-only. Checksums are recorded/validated as metadata but no file transfer is performed.
7. The master prompt is absent from this workspace, so the exact required scenarios 10–12 cannot be mapped or claimed as passing.

These are functional scope gaps, not hidden assumptions. Do not treat this implementation as production-complete multi-device synchronization until they are addressed.
