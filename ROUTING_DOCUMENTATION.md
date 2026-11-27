# Routing documentation

## Table of contents

- [Purpose](#purpose)
- [Route map](#route-map)
- [Role routing](#role-routing)
- [Guard behavior](#guard-behavior)
- [Code example](#code-example)
- [Common errors and fixes](#common-errors-and-fixes)

## Purpose

Document actual routes registered by `Frontend/client/src/App.jsx` and the role/path rules in `src/routes/roleConfig.js`.

## Route map

| Group | Paths |
| --- | --- |
| Public | `/`, `/about`, `/contact`, `/jobs`, `/jobs/:jobId`, `/companies`, `/training`, `/training/courses/:courseId`, `/skills-development`, `/career-guidance`, `/privacy-policy`, `/terms`, `/design-system`, `*` (not found). |
| Auth | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/reset-password/:token`, `/verify-email`, `/logout`, `/401`, `/403`. |
| Authenticated utility | `/offline/sync` behind `ProtectedRoute`. |
| Candidate assessment | `/candidate/assessments/:assessmentId` behind `ProtectedRoute` and `RoleRoute(job_seeker)`. |
| Role-configured | Routes generated from each role's `navigation` list, behind both guards. |

`BrowserRouter` is used; static hosting must provide an SPA fallback to `index.html`.

## Role routing

| Role key | Dashboard base path |
| --- | --- |
| `job_seeker` | `/candidate/dashboard` |
| `employer` | `/employer/dashboard` |
| `admin` | `/admin` |
| `super_admin` | `/admin/super` |
| `training_institute` | `/training/dashboard` |
| `skill_development_coordinator` | `/skills/dashboard` |

Each role's dashboard pages are generated from configured `navigation` entries. The route's `item.id`, `item.kind`, and role determine which dashboard module is rendered by `DashboardRoutePage.jsx`.

## Guard behavior

- `ProtectedRoute` reads `isAuthenticated` from `useAuth()`. Unauthenticated users are redirected to `/login` with the original location in `state.from`.
- `RoleRoute` also checks the user's role and exact configured route using `canAccessRoleRoute`; denial redirects to `/403`.
- `getPostLoginPath(role, returnTo)` accepts only root-relative return paths that do not start with `//`; otherwise it uses the role dashboard path.
- Unknown role keys have no dashboard route and fall back to `/403` after login path selection.

## Code example

The route guard is from `Frontend/client/src/routes/ProtectedRoute.jsx`:

```jsx
if (!isAuthenticated) {
  return <Navigate to="/login" replace state={{ from: location }} />
}
return children
```

To add a role page, add a navigation record in `src/routes/roleConfig.js`; `App.jsx` maps it into a guarded `<Route>`.

## Common errors and fixes

| Symptom | Cause and fix |
| --- | --- |
| Directly opening a nested URL returns 404 | Configure SPA fallback at the host. Do not send frontend paths to the API. |
| User lands on `/403` | Check `user.role` and that exact pathname exists in that role's `navigation`. |
| A valid intended return URL is ignored | `getPostLoginPath` permits only a safe local path; external and protocol-relative destinations are rejected. |
| Protected path always redirects | `AuthProvider` currently starts with `user=null` and auth methods are not integrated with a server. |
