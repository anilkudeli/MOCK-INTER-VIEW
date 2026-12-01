# Sync Engine

## Operation and state model

Each `OfflineSyncOperation` contains `operationId`, `userId`, `deviceId`, `entityType`, stable `entityId`, `operationType`, sanitized `payload`, `baseVersion`, `status`, `attemptCount`, `nextRetryAt`, `lastError`, and timestamps. Unique `operationId`, owner/device, status/retry, and entity indexes support idempotent processing and bounded work.

```mermaid
stateDiagram-v2
  [*] --> pending: local write/outbox materialized
  pending --> in_progress: worker claims
  in_progress --> synced: cloud apply acknowledged
  in_progress --> conflict: baseVersion mismatch
  in_progress --> failed: transient error
  failed --> pending: retry time reached
  failed --> dead_letter: max attempts reached
  dead_letter --> pending: user requests retry
  conflict --> synced: user resolves conflict
```

On startup, stale `in_progress` rows return to `pending`. Retries use capped exponential backoff and up to 20% jitter; after `SYNC_MAX_ATTEMPTS`, an operation is dead-lettered. The retry endpoint explicitly moves failed/dead-letter rows back to pending.

## Push, pull and idempotency

1. A local model write appends a UUID operation to the entity's embedded outbox in the same document write.
2. The materializer creates the durable operation record by unique `operationId`, ensures its device row exists, and removes only that embedded event. Re-running after a crash cannot duplicate the operation.
3. Batches sort by dependency (`session/profile/resume`, then `question`, `answer`, `evaluation`, `report`) and preserve creation order within each dependency group.
4. A cloud-side receipt with the same operation id returns the prior result. A new operation applies only if the remote version matches `baseVersion`; `create` requires absence and writes version 1. Deletes write tombstones rather than removing records.
5. Pull filters by authenticated owner and uses an opaque cursor containing `(updatedAt, _id)` to avoid skipping equal-timestamp records. Tombstones are returned. The server sets `updatedAt`; client timestamps in payloads do not control conflict ordering.

```mermaid
sequenceDiagram
  participant API
  participant Local as Local domain document
  participant Queue as OfflineSyncOperations
  participant Worker
  participant Cloud as Cloud SyncDocument
  API->>Local: save/update (single-document write)
  Local->>Local: append syncOutbox event atomically
  Worker->>Local: read pending embedded events
  Worker->>Queue: upsert by operationId
  Worker->>Local: pull projected event
  Worker->>Queue: claim ordered batch
  Worker->>Cloud: apply if baseVersion matches
  Cloud-->>Worker: synced/conflict + server version
  Worker->>Queue: persist outcome
```

## Conflict policies

- Mutable session/profile/question/resume/evaluation/report records: do not overwrite if `current.version !== baseVersion`; store local/remote snapshots in `SyncConflict`.
- Answers: append-only. A new answer id is accepted once; the same id with different contents creates a conflict.
- Resolution requires explicit `keep_local`, `keep_remote`, or caller-supplied `merge`; a resolution increments the server version and updates its server timestamp.
- Analytics are recomputed rather than synchronized. Resume file contents/audio are never part of payloads.

Conflicts are user-scoped at `GET /api/v1/sync/conflicts`; `POST /api/v1/sync/conflicts/:id/resolve` requires the same authenticated owner. No automatic last-write-wins policy is used.

## Device and API surface

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/sync/devices` | Register/refresh a user-owned device |
| POST | `/api/v1/sync/push` | Validate and process a bounded operation batch |
| GET | `/api/v1/sync/pull?since=<cursor>` | Pull owner-scoped records and tombstones |
| GET | `/api/v1/sync/status` | Counts by operation state |
| GET | `/api/v1/sync/conflicts` | List unresolved owner conflicts |
| POST | `/api/v1/sync/conflicts/:id/resolve` | Explicitly resolve one owner conflict |
| POST | `/api/v1/sync/retry` | Requeue failed/dead-letter operations |

The worker also runs on `SYNC_JOB_INTERVAL_MS`; `POST /sync/push` is the manual trigger. `APP_MODE=offline` only queues work and does not issue cloud writes.

## Validation and tests

Operation keys and payload fields are allowlisted per entity; secret/token/password/storage-path/audio fields are removed or rejected, and Mongo operators/dotted keys are rejected. The sync API is globally rate-limited and uses the normal authentication middleware. Exact normal-domain Zod schema reuse and cloud-domain collection hydration remain documented limitations in [OFFLINE_ONLINE_ARCHITECTURE.md](./OFFLINE_ONLINE_ARCHITECTURE.md).

Run:

```powershell
cd Backend
npm test -- tests/integration/offlineSync.test.js tests/unit/operatingMode.test.js tests/unit/offlineProviderRouting.test.js
npm run test:e2e:sync
```
