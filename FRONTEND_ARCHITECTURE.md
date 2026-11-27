# Frontend architecture

## Table of contents

- [Purpose](#purpose)
- [Runtime layers](#runtime-layers)
- [Source layout](#source-layout)
- [Application startup](#application-startup)
- [Code example](#code-example)
- [Common errors and fixes](#common-errors-and-fixes)

## Purpose

Describe the current client composition, using `Frontend/client/src` and its actual Vite configuration. The backend is not present in this checkout.

## Runtime layers

```mermaid
flowchart LR
  Entry[src/main.jsx] --> I18n[src/translations/i18n.js]
  Entry --> App[src/App.jsx]
  App --> Router[React Router routes]
  Router --> Guards[ProtectedRoute and RoleRoute]
  Router --> Layouts[Public, auth, dashboard layouts]
  Layouts --> Pages[Public/auth/dashboard/offline pages]
  Pages --> Components[Common UI components]
  Pages --> Local[IndexedDB repositories and session drafts]
  App --> Queue[OfflineQueueSyncProvider]
  Vite[vite.config.js] --> PWA[Workbox service worker]
```

The client currently has no API client/service module with concrete backend requests. `VITE_API_URL` affects generated service-worker matching/caching rules, not application API calls.

## Source layout

| Path | Responsibility |
| --- | --- |
| `Frontend/client/src/main.jsx` | Imports CSS and i18n, mounts `App`. |
| `Frontend/client/src/App.jsx` | Providers, lazy route components, public/auth routes, and role-generated routes. |
| `Frontend/client/src/pages/public/` | Public landing, job, company, training, legal, and contact pages. |
| `Frontend/client/src/pages/auth/` | Login, registration, password recovery, verification, logout, 401/403 pages. |
| `Frontend/client/src/pages/dashboard/` | Dashboard router and role-specific modules. |
| `Frontend/client/src/routes/` | Role definitions and route guards. |
| `Frontend/client/src/components/common/` | Shared controls, states, tables, dialogs, offline UI. |
| `Frontend/client/src/components/layout/Layouts.jsx` | Public, auth, and dashboard shell layouts. |
| `Frontend/client/src/context/AuthContext.jsx` | Auth state/action interface; actions are currently backend-unavailable. |
| `Frontend/client/src/offline/` | Dexie schema, repositories, queue, and queue provider. |
| `Frontend/client/src/translations/` | i18next initialization and en/te/hi JSON resources. |

## Application startup

`main.jsx` imports `index.css`, initializes i18n through its side-effect import, and mounts `<App />` inside React `StrictMode`. `App` wraps routes in `AuthProvider`, `BrowserRouter`, and `OfflineQueueSyncProvider`; the global offline banner sits above the route outlet. Pages are lazy loaded and use a translated suspense fallback.

## Code example

From `Frontend/client/src/main.jsx`:

```jsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './translations/i18n'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode><App /></StrictMode>,
)
```

Vite aliases `@`, `@components`, `@pages`, `@routes`, and `@services` are defined in `Frontend/client/vite.config.js`.

## Common errors and fixes

| Symptom | Fix |
| --- | --- |
| Alias resolves in Vite but not an editor | Use aliases configured in `vite.config.js`; this project is JavaScript and does not include a TypeScript path config. |
| A page flashes missing translation keys | Keep the i18n side-effect import before rendering in `main.jsx`; use an existing namespace/resource key. |
| A protected route redirects to login | Expected when `AuthProvider` has no authenticated user; current auth integration cannot populate one. |
| Offline queue provider shows an error | Inspect queue status and storage; sync handlers need a real backend contract before registration. |
