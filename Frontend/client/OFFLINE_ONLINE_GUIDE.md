# Offline/online guide location

## Table of contents

- [Purpose](#purpose)
- [How it works](#how-it-works)
- [Code example](#code-example)
- [Common errors and fixes](#common-errors-and-fixes)

## Purpose

The canonical offline/online guide is at [OFFLINE_ONLINE_GUIDE.md](../../OFFLINE_ONLINE_GUIDE.md) in the repository root. This file points to that maintained reference.

## How it works

It documents the actual Dexie stores, session drafts, sync queue, Workbox rules, and the important limitation that no backend sync handlers are registered.

## Code example

```js
processSyncQueue({ userId })
```

This call is used by `src/offline/QueueSync.jsx` when the user is online and authenticated.

## Common errors and fixes

| Symptom | Fix |
| --- | --- |
| Queue says `handler_unavailable` | No production handler is registered; implement the documented backend contract first. |
| Offline page has no records | Only records explicitly stored in this browser can be read offline. |
