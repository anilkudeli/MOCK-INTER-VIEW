# Testing guide location

## Table of contents

- [Purpose](#purpose)
- [How it works](#how-it-works)
- [Code example](#code-example)
- [Common errors and fixes](#common-errors-and-fixes)

## Purpose

The canonical testing guide and current report are at [TESTING_GUIDE.md](../../TESTING_GUIDE.md) in the repository root.

## How it works

The client uses Vitest/Testing Library/MSW for unit/component tests, Node's built-in runner for legacy tests, and Playwright/axe for E2E. E2E requires an explicitly configured real test backend.

## Code example

```powershell
npm test
npm run test:e2e
```

Run these commands from `Frontend/client`.

## Common errors and fixes

| Symptom | Fix |
| --- | --- |
| Playwright cases skip | Configure `E2E_BACKEND_ENV=test` and `E2E_BACKEND_URL`; service-backed tests need implemented features/fixtures too. |
| MSW reports an unhandled request | Add a unit-only handler under `tests/unit/support/mswServer.js`. |
