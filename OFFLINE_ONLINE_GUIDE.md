# Offline and online guide

## Table of contents

- [Purpose](#purpose)
- [Offline architecture](#offline-architecture)
- [Local stores and drafts](#local-stores-and-drafts)
- [Queue and sync behavior](#queue-and-sync-behavior)
- [PWA cache rules](#pwa-cache-rules)
- [Code example](#code-example)
- [Common errors and fixes](#common-errors-and-fixes)

## Purpose

Describe offline features as implemented in `Frontend/client/src/offline`, `src/utils`, `src/hooks`, and `vite.config.js`. Local availability is not evidence that a server mutation was synchronized.

## Offline architecture

```mermaid
flowchart TD
  UI[Dashboard/page action] --> Repo[Offline repository]
  Repo --> DB[(Dexie IndexedDB)]
  Repo --> Queue[(syncQueue store)]
  Online[useOnlineStatus online event] --> Provider[OfflineQueueSyncProvider]
  Provider --> Processor[processSyncQueue]
  Processor --> Handler{Registered handler?}
  Handler -->|No: current production state| Failed[failed: handler_unavailable]
  Handler -->|Yes: integration required| API[Backend mutation]
  API -->|409/version| Conflict[conflict + server version]
  API -->|success| Done[succeeded]
  API -->|other failure| Retry[backoff / failed]
```

`OfflineQueueSyncProvider` retries when the user is online and has a `user.id`. `processSyncQueue` also checks `navigator.onLine`. On this checkout there are no registered production handlers, so pending operations stop as `handler_unavailable` rather than being sent.

## Local stores and drafts

`src/offline/database.js` defines the `employment-platform-offline` Dexie database and stores: `savedJobs`, `jobsCache`, `profileCache`, `trainingContent`, `notifications`, `syncQueue`, and `meta`. The v1 `courses` store is migrated to user-scoped `trainingContent` in v2.

`src/offline/repositories.js` implements local read/write helpers for saved jobs, profile drafts, cached records, and notification records. User changes clear previous-user IndexedDB records, prefixed session drafts, and private `api-*` Cache Storage entries. Logout cleanup calls `clearOfflineData`.

Other browser-local data:

- Assessment answer drafts use session storage keys prefixed `employment-platform:assessment-draft:v1:` and include an expiry timestamp. They do not sync.
- Employer job form drafts use `employment-platform:employer-job-draft:v1` in session storage and are removed during logout cleanup.
- Language selection uses localStorage key `app-language`.

## Queue and sync behavior

Supported queue types: `job.save`, `job.unsave`, `profile.update`, `notification.read`. The Zod schemas validate payload shape before enqueue. Queue processing orders by creation time, claims pending items transactionally, marks stale syncing items failed, and retries transient errors with exponential delay capped at five minutes and five attempts. HTTP 409 or a returned server version becomes a conflict.

`resolveSyncConflict(..., 'use_server')` requires a per-operation conflict resolver. `keep_mine` requeues the local operation. Since no resolver/handler is registered in production, these are extension points rather than active API integration.

## PWA cache rules

`Frontend/client/vite.config.js` configures `vite-plugin-pwa` with `registerType: 'autoUpdate'`, an app-shell navigation fallback excluding `/api`, and runtime GET rules only when `VITE_API_URL` parses:

- auth-like GET: `NetworkOnly`;
- profile/account/me GET: `NetworkFirst`, cache `api-profile`, one-day expiry;
- other API GET: `StaleWhileRevalidate`, cache `api-lists`, seven-day expiry.

POST/PUT/DELETE are not cached by these rules. The first service-worker installation requires a connection and a secure context in production.

## Code example

`src/offline/syncQueue.js` begins processing with a real online check and explicit handler lookup:

```js
if (globalThis.navigator && !globalThis.navigator.onLine) {
  return { processed: 0, stopped: 'offline' }
}
const handler = handlers.get(item.type)
if (!handler) {
  // The item is marked failed with handler_unavailable.
  return { processed, stopped: 'handler_unavailable' }
}
```

## Common errors and fixes

| Symptom | Cause and fix |
| --- | --- |
| Offline route opens but data is empty | The app shell is cached separately; only explicitly stored records can be read offline. |
| Queue shows handler unavailable | A matching server contract and `registerSyncHandler` implementation are missing. Do not claim sync succeeded. |
| “Use server version” cannot be selected | Register a domain-specific conflict resolver only after defining server-version semantics. |
| Local data disappears after account switch/logout | This is intentional privacy cleanup; local drafts are not an account backup. |
| DevTools Offline does not show installed PWA behavior | Use `npm run build` then `npm run preview`, load once online, and wait for service-worker activation. |
