# API integration

## Table of contents

- [Purpose](#purpose)
- [Endpoint map](#endpoint-map)
- [Backend dependencies](#backend-dependencies)
- [Current client behavior](#current-client-behavior)
- [Code example](#code-example)
- [Common errors and fixes](#common-errors-and-fixes)

## Purpose

Record implemented network calls and integration requirements from the code in `Frontend/client`. This is an inventory, not a proposal of endpoint paths. No backend routes/controllers are present under `Backend/` in this checkout.

## Endpoint map

**Implemented HTTP endpoint calls in frontend source: none.** Searches of `src/` find no `fetch`, Axios request, XHR, socket client, or concrete API path. `axios` is installed but unused by current source.

| Feature | Implemented method/path | Frontend code today |
| --- | --- | --- |
| Login, registration, password reset, email verification | None | `AuthContext.jsx` calls `requireBackend`, which rejects and sets an unavailable notice. |
| Job/company/training search and details | None | Public pages render integration-unavailable states; search fields update URL/UI state. |
| Job application, save, publish | None | Apply shows a sign-in prompt; save/publish controls are unavailable or disabled. Offline repositories can store a real record locally. |
| Profile/resume/education/skills writes | None | Profile draft can be stored locally. Resume and other live updates need services. |
| Admin verification/moderation | None | Current queues are empty and no request is made. |
| Notification fetch/stream/read | None | Local notification store and queue type exist; no REST or socket connection exists. |
| Sync queue mutations | None | Operation handlers are not registered; queued operations stop with `handler_unavailable`. |

## Backend dependencies

Implement and document contracts before connecting these features:

1. **Identity:** login/session/token refresh, registration, logout/revocation, password reset request/consume, email verification, current-user/profile and role claims.
2. **Jobs:** search/filter/sort/page, job details, save/unsave, submit application, company summaries.
3. **Employer:** company profile, create/update/publish job, applicant inbox, candidate details, interview scheduling.
4. **Administration:** pending employer verification and approve/reject, job/training moderation, user/role/settings/audit/report data and actions.
5. **Training:** catalog/details, batches, enrollment, assessments/results, learner progress, certificates.
6. **Notifications:** list/read endpoints plus an agreed server push transport/event schema for real-time arrival.
7. **Offline synchronization:** authenticated mutation handlers for `job.save`, `job.unsave`, `profile.update`, and `notification.read`; define idempotency, authorization, conflict version shape, and retry semantics.
8. **Contact and content:** contact submission and any live public content/statistics that the UI is expected to show.

## Current client behavior

`VITE_API_URL` is read by `vite.config.js` only to construct Workbox GET cache matchers. API-like GETs are stale-while-revalidate; profile-like GETs are network-first; auth-like GETs are network-only. These cache rules do not issue requests or define contracts. `VITE_SOCKET_URL` appears only in `.env.example` and has no client consumer.

`src/offline/syncQueue.js` exposes `registerSyncHandler` and `registerConflictResolver` extension points. No production module currently registers either. Do not treat local queue insertion as a server write.

## Code example

Current auth boundary in `Frontend/client/src/context/AuthContext.jsx`:

```jsx
const requireBackend = useCallback(async () => {
  setNotice(t('auth.integrationUnavailable'))
  throw new Error(t('auth.integrationUnavailable'))
}, [t])

const login = useCallback((credentials) => requireBackend(credentials), [requireBackend])
```

When a real API is added, put calls in a service module, return typed/validated data, and register offline handlers only against the agreed mutation contracts.

## Common errors and fixes

| Symptom | Cause and fix |
| --- | --- |
| `VITE_API_URL` is set but the app still shows unavailable | It currently configures service-worker matching only. Implement and call an API service. |
| `VITE_SOCKET_URL` has no effect | No socket client exists. Define transport, auth, event names, payloads, reconnect, and cleanup before adding one. |
| Offline queue immediately fails | Expected without a registered operation handler. Do not label this as synced. |
| Browser CORS/network errors after adding a service | Configure the backend's explicit frontend origin, credentials policy, and preflight methods; never mask it with a production proxy shortcut. |
