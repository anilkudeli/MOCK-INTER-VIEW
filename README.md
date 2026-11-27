# Employment Platform

## Table of contents

- [Purpose](#purpose)
- [How it works](#how-it-works)
- [Current implementation](#current-implementation)
- [Quick start](#quick-start)
- [Code example](#code-example)
- [Architecture](#architecture)
- [Documentation](#documentation)
- [Common errors and fixes](#common-errors-and-fixes)
- [Documentation checklist](#documentation-checklist)

## Purpose

This repository contains a React employment, job-search, training, and career-development frontend. The implemented client is under `Frontend/client`. The root `Backend/` directory currently contains only `CLAUDE.md`; no backend server or API route implementation is present.

## How it works

Vite serves/builds the React single-page app. `src/App.jsx` registers public/auth routes and generates guarded dashboard routes from role configuration. The client stores selected offline records in IndexedDB; real remote data and auth are not connected in this checkout.

## Current implementation

- React 19, Vite 8, React Router, Tailwind CSS, and `react-i18next`.
- Six role configurations in `Frontend/client/src/routes/roleConfig.js`.
- IndexedDB offline stores and a retry/conflict queue in `Frontend/client/src/offline/`.
- PWA and service-worker caching rules in `Frontend/client/vite.config.js`.
- Vitest/Testing Library/MSW and Playwright/axe test scaffolding under `Frontend/client/tests/`.
- Several data-backed screens explicitly report unavailable integration. Auth actions in `AuthContext` currently reject with an integration-unavailable message.

## Quick start

```powershell
cd Frontend/client
npm ci
npm run dev
```

Other project commands:

```powershell
npm run build
npm run preview
npm run lint
npm test
npm run test:coverage
npm run test:e2e
```

## Code example

The client package defines its development command as `"dev": "vite"` in `Frontend/client/package.json`:

```powershell
cd Frontend/client
npm run dev
```

Use `npm run test:e2e` only with the dedicated test environment documented in [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md) and [TESTING_GUIDE.md](TESTING_GUIDE.md).

## Architecture

```mermaid
flowchart TD
  Browser[Browser: React app and React Router]
  Pages[Public, auth, and role dashboard pages]
  Shared[Shared components and i18n]
  Offline[Dexie stores and sync queue]
  SW[PWA service worker]
  API[Backend API: not implemented in this checkout]
  Browser --> Pages
  Pages --> Shared
  Pages --> Offline
  Browser --> SW
  Pages -. integration required .-> API
  Offline -. handlers not registered .-> API
```

## Documentation

| File | Covers |
| --- | --- |
| [FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md) | Source layout, runtime layers, and current boundaries |
| [COMPONENT_DOCUMENTATION.md](COMPONENT_DOCUMENTATION.md) | Shared component props, variants, and examples |
| [ROUTING_DOCUMENTATION.md](ROUTING_DOCUMENTATION.md) | Public routes, role route generation, and guards |
| [API_INTEGRATION.md](API_INTEGRATION.md) | Implemented endpoint map (currently empty) and backend dependencies |
| [AUTHENTICATION_FLOW.md](AUTHENTICATION_FLOW.md) | Forms, context methods, route protection, and current auth limitation |
| [OFFLINE_ONLINE_GUIDE.md](OFFLINE_ONLINE_GUIDE.md) | PWA cache, IndexedDB, drafts, queue, and sync behavior |
| [UI_DESIGN_SYSTEM.md](UI_DESIGN_SYSTEM.md) | Tailwind tokens, shared styles, and accessibility patterns |
| [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md) | Runtime variables and local setup |
| [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) | Build, hosting, service worker, and deployment checks |
| [TESTING_GUIDE.md](TESTING_GUIDE.md) | Unit, integration, E2E tests, report, and known gaps |

## Common errors and fixes

| Symptom | Cause and fix |
| --- | --- |
| `npm` cannot find `package.json` | Run commands from `Frontend/client`, not the repository root. |
| Deep link returns a host 404 | Configure static hosting to serve `index.html` for frontend routes; keep `/api` paths routed to the API. |
| Auth or live data shows “unavailable” | This checkout has no connected backend implementation. Configure and implement the real API contract; do not substitute sample data. |
| Offline queue reports handler unavailable | `syncQueue.js` has no registered production network handlers yet. Register a handler only after its backend contract exists. |
| E2E tests are skipped | Set `E2E_BACKEND_ENV=test` and `E2E_BACKEND_URL` for a dedicated test environment. See the testing guide. |

## Documentation checklist

- [x] README.md
- [x] FRONTEND_ARCHITECTURE.md
- [x] COMPONENT_DOCUMENTATION.md
- [x] ROUTING_DOCUMENTATION.md
- [x] API_INTEGRATION.md
- [x] AUTHENTICATION_FLOW.md
- [x] OFFLINE_ONLINE_GUIDE.md
- [x] UI_DESIGN_SYSTEM.md
- [x] ENVIRONMENT_SETUP.md
- [x] DEPLOYMENT_GUIDE.md
- [x] TESTING_GUIDE.md
- [x] All requested files include a table of contents, code-grounded paths/examples, and common troubleshooting notes.
- [x] Mermaid architecture, authentication, and offline sync diagrams included.
- [x] Endpoint map and Backend dependencies list included; absence of implemented endpoints is stated.
- [x] Shared component props and variants documented from source signatures.
- [x] Every document is intended to stay below 400 lines.
