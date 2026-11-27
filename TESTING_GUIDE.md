# Testing guide

## Table of contents

- [Purpose](#purpose)
- [How it works](#how-it-works)
- [Commands and test layers](#commands-and-test-layers)
- [MSW and E2E isolation](#msw-and-e2e-isolation)
- [E2E environment](#e2e-environment)
- [Current test report](#current-test-report)
- [Coverage by module](#coverage-by-module)
- [Known gaps](#known-gaps)
- [Code example](#code-example)
- [Common errors and fixes](#common-errors-and-fixes)
- [Documentation checklist](#documentation-checklist)

## Purpose

Document test tooling/config from `Frontend/client/package.json`, `vitest.config.js`, `playwright.config.js`, and `tests/`. The report below reflects the last run in this workspace, not a claim that unavailable backend flows were verified.

## How it works

Vitest runs jsdom component tests with RTL and MSW setup; two legacy Node suites run separately. Playwright launches/uses a frontend only when a test backend is explicitly configured, and E2E requests are not mocked.

## Commands and test layers

Run in `Frontend/client`:

| Command | What it runs |
| --- | --- |
| `npm test` | `test:unit` then `test:legacy`. |
| `npm run test:unit` | Vitest + jsdom + React Testing Library. |
| `npm run test:unit:watch` | Vitest watch mode. |
| `npm run test:coverage` | Vitest V8 line/branch/function coverage under `coverage/`. |
| `npm run test:legacy` | Node built-in route and offline tests. |
| `npm run test:e2e` | Playwright specs; JSON/HTML reports under ignored output dirs. |
| `npm run lint` | ESLint on `src/`. |

Vitest includes only `tests/unit/**/*.test.{js,jsx}`. Legacy `node:test` files are intentionally run by Node directly. Current tests cover auth validation (en/te/hi), register/forgot/reset validation, protected-route redirect, six-role route authorization, job query filters, apply sign-in prompt, MSW interception, role configuration, and queue/storage behavior.

## MSW and E2E isolation

`tests/unit/setup.js` starts MSW with `onUnhandledRequest: 'error'`; the unit-only test handler is in `tests/unit/support/mswServer.js`. The Playwright suite does not use MSW, `page.route`, or backend mocks; it expects the configured backend to be real and dedicated to tests.

Playwright adds axe checks on home/login and layout checks at 360, 768, 1280, and 1920 px. The test cases include role logins, job posting, admin verification, notification arrival, and offline queue round-trip, but the service-backed workflow suite is gated until application integrations exist.

## E2E environment

Set environment variables in the shell, not in committed files:

```powershell
$env:E2E_BACKEND_ENV = 'test'
$env:E2E_BACKEND_URL = 'http://127.0.0.1:8080'
$env:E2E_JOB_SEEKER_EMAIL = 'seeded-user@example.test'
$env:E2E_JOB_SEEKER_PASSWORD = 'from-test-secret-store'
npx playwright install chromium
npm run test:e2e
```

`playwright.config.js` rejects `E2E_BACKEND_URL` unless `E2E_BACKEND_ENV=test` and passes that URL to Vite as `VITE_API_URL`. Set `E2E_BASE_URL` for a separately running frontend. Role tests require seeded accounts for all six configured roles. Do not use production accounts or data.

Set `E2E_APP_WORKFLOWS_READY=true` only once the application auth/job/admin/notification/sync workflows and test fixtures are implemented. The test suite does not create or clean backend data today.

## Current test report

Last run: **2026-11-26**.

| Total discovered | Passed | Failed | Skipped |
| ---: | ---: | ---: | ---: |
| 33 | 23 | 0 | 10 |

Breakdown: Vitest **10/10 passed**; Node role **6/6 passed**; Node offline **7/7 passed**; Playwright **10 skipped** because `E2E_BACKEND_ENV`/`E2E_BACKEND_URL` were not configured. ESLint passed. Coverage command reported 11.01% line coverage (10.42% statements, 8.68% branches, 9.44% functions).

## Coverage by module

Vitest V8 line coverage; Node legacy tests do not contribute to this metric.

| Source module | Lines |
| --- | ---: |
| `src/App.jsx` | 0.0% |
| `src/components/common/` | 25.6% |
| `src/components/layout/` | 12.9% |
| `src/context/` | 56.3% |
| `src/hooks/` | 44.0% |
| `src/offline/` | 10.3% |
| `src/pages/auth/` | 41.0% |
| `src/pages/dashboard/` | 0.4% |
| `src/pages/design-system/` | 0.0% |
| `src/pages/offline/` | 0.0% |
| `src/pages/public/` | 38.0% |
| `src/routes/` | 60.0% |
| `src/utils/` | 3.5% |
| **Overall** | **11.0%** |

## Known gaps

- `Backend/` contains only `CLAUDE.md`; no real test service, endpoint contracts, or seeded test data exist.
- `AuthContext` auth calls currently return integration-unavailable. Job publishing and admin verification queues have unavailable/empty behavior; notifications have no event stream; sync handlers are unregistered.
- All 10 Playwright cases were skipped; browser responsiveness, axe, real login/role session behavior, real sync, and backend mutation tests are not verified.
- Overall line coverage is low. Dashboard and offline page modules have almost no component-level tests.
- E2E assertions/data cleanup need to be aligned with the eventual backend contracts and fixtures before enabling `E2E_APP_WORKFLOWS_READY`.

## Code example

The MSW smoke test in `Frontend/client/tests/unit/msw.test.js` issues a request that is intercepted by the unit-test server:

```js
const response = await fetch('https://unit.test/api/test/health')
expect(await response.json()).toEqual({ status: 'ok' })
```

## Common errors and fixes

| Symptom | Fix |
| --- | --- |
| Unit test reaches a real network | Add an MSW handler in `tests/unit/support/mswServer.js`; keep unhandled requests as errors. |
| E2E cases are skipped | Configure dedicated test backend vars. Integration workflow tests additionally need implementations and seeded data. |
| Playwright reports missing Chromium | Run `npx playwright install chromium`. |
| Coverage appears lower than Node test coverage | V8 coverage is collected for Vitest only; Node legacy suites do not add coverage. |

## Documentation checklist

- [x] `README.md` — purpose, quick start, architecture map, and docs index.
- [x] `FRONTEND_ARCHITECTURE.md` — runtime layers and Mermaid architecture diagram.
- [x] `COMPONENT_DOCUMENTATION.md` — shared component props, variants, and usage.
- [x] `ROUTING_DOCUMENTATION.md` — route map, six roles, and guard behavior.
- [x] `API_INTEGRATION.md` — implemented endpoint map and Backend dependencies list.
- [x] `AUTHENTICATION_FLOW.md` — actual form/context/guard behavior and Mermaid flow.
- [x] `OFFLINE_ONLINE_GUIDE.md` — local storage, cache, queue, and Mermaid sync flow.
- [x] `UI_DESIGN_SYSTEM.md` — tokens, styles, and accessibility conventions.
- [x] `ENVIRONMENT_SETUP.md` — actual variables and commands.
- [x] `DEPLOYMENT_GUIDE.md` — build output and provider-neutral static hosting requirements.
- [x] `TESTING_GUIDE.md` — real commands, report, coverage, and known gaps.
- [x] All requested root files have a TOC, purpose/how-it-works sections, real paths/examples, and common errors/fixes; each is under 400 lines.
