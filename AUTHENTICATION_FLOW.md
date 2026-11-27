# Authentication flow

## Table of contents

- [Purpose](#purpose)
- [Current flow](#current-flow)
- [Route access](#route-access)
- [Code example](#code-example)
- [Common errors and fixes](#common-errors-and-fixes)

## Purpose

Explain the implemented form, context, and route-guard behavior in `Frontend/client`. This frontend does not currently have a backend auth integration or persistent session restoration.

## Current flow

```mermaid
flowchart TD
  Visitor[Visitor opens auth route] --> Form[React Hook Form and Zod validation]
  Form -->|invalid| Errors[Localized validation messages]
  Form -->|valid and online| Action[AuthContext action]
  Action --> Unavailable[requireBackend sets notice and rejects]
  Form -->|offline| Offline[Localized internet-required notice]
  Visitor --> Protected[ProtectedRoute / RoleRoute]
  Protected -->|no user| Login[Redirect to /login, preserve location]
  Protected -->|user has wrong role/path| Forbidden[/403]
  Protected -->|authenticated and authorized| Page[Role dashboard page]
```

`AuthPages.jsx` has login, register, forgot/reset password, verify-email, logout, unauthorized, and forbidden pages. Login/register/reset schemas use Zod and `zodResolver`; field messages come from i18n. Online-only actions check `useOnlineStatus` before invoking context methods.

## Route access

`AuthProvider` exposes `user`, `isAuthenticated`, `notice`, `clearNotice`, `login`, `register`, `requestPasswordReset`, `resetPassword`, `verifyEmail`, and `logout`. In the current implementation `user` starts as `null`; there is no token/cookie bootstrap.

`ProtectedRoute` requires an authenticated user. `RoleRoute` additionally checks `allowedRoles` and `canAccessRoleRoute(user.role, location.pathname)`. Both checks are client-side navigation guards, not server-side authorization. A future backend must authorize every protected data request independently.

Successful role destinations are derived by `getPostLoginPath` from `src/context/AuthContext.jsx`. Safe local `state.from.pathname` is preferred; otherwise the role dashboard path is used.

## Code example

Current role landing logic:

```js
export function getPostLoginPath(role, returnTo) {
  if (typeof returnTo === 'string' && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
    return returnTo
  }
  return roleDashboardPaths[role] || '/403'
}
```

## Common errors and fixes

| Symptom | Cause and fix |
| --- | --- |
| Valid credentials still show integration unavailable | `AuthContext` is deliberately not connected to a backend. Implement the identity API and session restoration. |
| Direct dashboard URL returns to login | No `user` is populated in current `AuthProvider`; this is expected until session integration exists. |
| User reaches `/403` | Compare role and path with `src/routes/roleConfig.js`; do not weaken the guard to hide a missing route. |
| Logout clears local data but does not revoke a server session | Local cleanup is implemented; remote logout/revocation requires an identity endpoint. |
| UI guard is mistaken for security | Enforce role/resource authorization on the server for every API operation. |
