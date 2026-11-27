# Environment setup

## Table of contents

- [Purpose](#purpose)
- [How it works](#how-it-works)
- [Requirements and install](#requirements-and-install)
- [Environment variables](#environment-variables)
- [Commands](#commands)
- [Code example](#code-example)
- [Common errors and fixes](#common-errors-and-fixes)

## Purpose

Set up the Vite client from `Frontend/client`. Runtime configuration in `.env.example` contains placeholders only; it does not provision an API or socket service.

## Requirements and install

Use a Node/npm version accepted by installed Vite package engine metadata. Run dependency install from the client folder:

```powershell
cd Frontend/client
npm ci
Copy-Item .env.example .env.local
npm run dev
```

`.env.local` is git-ignored. Do not put secrets in `VITE_*` variables: Vite exposes these values to browser code/build output.

## How it works

Vite loads client environment variables at startup/build. `vite.config.js` separately calls `loadEnv` to build Workbox cache matchers. The checked-in `.env.example` contains placeholders; no backend is started by `npm run dev`.

## Environment variables

| Variable | Example in `.env.example` | Current consumer |
| --- | --- | --- |
| `VITE_API_URL` | `https://api.example.com` | `vite.config.js` uses it to derive Workbox GET cache patterns; application source does not call it. |
| `VITE_SOCKET_URL` | `https://socket.example.com` | No current source consumer; no socket client is implemented. |
| `E2E_BACKEND_ENV` | Not in app `.env.example` | Playwright requires exact `test` when an E2E backend URL is supplied. |
| `E2E_BACKEND_URL` | Dedicated test API URL | Playwright config passes it to Vite as `VITE_API_URL`; must be a disposable test backend. |
| `E2E_BASE_URL` | `http://127.0.0.1:5173` | Optional already-running E2E frontend URL. |
| `E2E_*_EMAIL/PASSWORD` | Not committed | Playwright seed accounts for role-specific E2E. Store in local CI secrets, not files. |
| `E2E_APP_WORKFLOWS_READY` | Not committed | Enable only after backend-connected workflow implementations/fixtures are ready. |

## Commands

```powershell
npm run dev
npm run build
npm run preview
npm run lint
npm test
npm run test:coverage
npm run test:e2e
```

The Playwright browser can be installed with `npx playwright install chromium`. Environment-specific E2E setup is in `TESTING_GUIDE.md`.

## Code example

`.env.example` currently contains:

```dotenv
VITE_API_URL=https://api.example.com
VITE_SOCKET_URL=https://socket.example.com
```

Replace examples only with environment-owned URLs; current app does not make API/socket connections from these values.

## Common errors and fixes

| Symptom | Fix |
| --- | --- |
| Variables are `undefined` in browser | Use the `VITE_` prefix, restart Vite after edits, and read via `import.meta.env`. |
| Vite config sees a value but page does not | Vite config uses `loadEnv`; browser source only receives `VITE_` values, and `VITE_API_URL` is not currently used by source. |
| Secrets appear in bundle | Remove them from `VITE_*`; browser-bundled values are public. |
| E2E points to an unsafe environment | Set `E2E_BACKEND_ENV=test` and use a disposable test URL/account set only. |
