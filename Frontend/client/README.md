# Frontend client

## Table of contents

- [Purpose](#purpose)
- [How it works](#how-it-works)
- [Quick start](#quick-start)
- [Common errors and fixes](#common-errors-and-fixes)

## Purpose

This folder is the Vite/React client package. The repository-level [README](../../README.md) and architecture docs are canonical.

## How it works

`src/main.jsx` mounts `src/App.jsx`; `vite.config.js` supplies React, PWA, and aliases. The backend has no implementation in this checkout.

## Quick start

```powershell
npm ci
npm run dev
```

See [environment setup](../../ENVIRONMENT_SETUP.md), [deployment](../../DEPLOYMENT_GUIDE.md), and [testing](../../TESTING_GUIDE.md).

## Common errors and fixes

| Error | Fix |
| --- | --- |
| `package.json` not found | Run the command with this folder as the working directory. |
| Auth says unavailable | Auth actions require a backend; see [API integration](../../API_INTEGRATION.md). |
