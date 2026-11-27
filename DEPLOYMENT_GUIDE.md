# Deployment guide

## Table of contents

- [Purpose](#purpose)
- [Build and preview](#build-and-preview)
- [Production configuration and security](#production-configuration-and-security)
- [Bundle and Lighthouse checks](#bundle-and-lighthouse-checks)
- [Netlify deployment](#netlify-deployment)
- [Vercel deployment](#vercel-deployment)
- [Nginx deployment](#nginx-deployment)
- [CI workflow](#ci-workflow)
- [Pre-release checklist](#pre-release-checklist)
- [Rollback plan](#rollback-plan)
- [Common errors and fixes](#common-errors-and-fixes)

## Purpose

This guide deploys the Vite/React frontend in `Frontend/client`. It describes static hosting, production headers, and rollback. The checkout has no backend service implementation: `Backend/` only has `CLAUDE.md`, and the auth provider currently reports that API integration is unavailable. Deploying the frontend does not make login, registration, or API operations production-ready; connect and verify the real backend first.

## Build and preview

Use Node 24 and the committed lockfile. Build-time `VITE_*` values are public and compiled into client assets.

```powershell
cd Frontend/client
npm ci
Copy-Item .env.production.example .env.production
# Replace example URLs with public HTTPS service URLs before the build.
npm run lint
npm test
npm run build:report
npm run check:bundle-secrets
npm run preview -- --host 127.0.0.1
```

`npm run build` runs Vite into `Frontend/client/dist`. `npm run build:report` also writes `bundle-report.md` and `dist/route-bundle-report.md` from `dist/.vite/manifest.json`. `npm run preview` serves that build locally. The `dist` directory is the publish artifact; do not publish the source tree or `.env.production`.

## Production configuration and security

Start from [Frontend/client/.env.production.example](Frontend/client/.env.production.example). The only currently consumed variable is `VITE_API_URL` in `vite.config.js` to create optional Workbox API cache matchers; `VITE_SOCKET_URL` is reserved for future client integration and is not currently read by app source. The backend itself is absent. Set public service origins in the hosting environment, and never put credentials or signing keys in any `VITE_*` variable.

`Frontend/client/index.html` sets a `no-referrer` policy because password and verification email links may initially contain one-time tokens. `AuthPages.jsx` takes those tokens into component memory, then removes them from the visible URL. They are not written to local storage. No `dangerouslySetInnerHTML` or direct `innerHTML` use exists in `src`; React escapes normal text output. Keep that pattern. If rich HTML is added later, sanitize it with a maintained allowlist sanitizer before rendering.

The Netlify and Vercel configs, plus `deploy/security-headers.conf`, provide a restrictive CSP and common browser security headers. The initial CSP allows same-origin API and image requests. Add actual API, socket, or avatar service origins to the appropriate CSP directive during deployment; do not add a broad `https:` wildcard. The current CSS fetches Google Fonts, so `style-src` and `font-src` allow Google font endpoints. To remove those external requests, self-host the font files and update `src/index.css` and the CSP.

`Strict-Transport-Security` is only appropriate after the production host and all covered subdomains serve HTTPS. Keep TLS enabled and redirect HTTP to HTTPS. The deployment needs these cache rules:

- Hashed `/assets/*`: `public, max-age=31536000, immutable`.
- `/index.html`, `/sw.js`, and `/workbox-*.js`: no-cache/no-store; service worker also needs `Service-Worker-Allowed: /`.
- Manifest and other unhashed public files: revalidate or use a short cache lifetime.

The built frontend currently contains only local small SVG icons; `src/assets/hero.png` is unused and not emitted. User avatars are runtime-provided URLs, so production CSP must allow the actual avatar host. Use appropriately sized WebP/AVIF sources on the backend/CDN for real photographs.

## Bundle and Lighthouse checks

`npm run build:report` measures the built entry and route areas in raw and gzip bytes. The generated report accounts for the startup shell and shared static imports, then shows the additional first-load bytes for Public, Authentication, Job seeker, Employer, Admin, Training, Offline, and Design system areas. Use this report to catch regressions; it is a build artifact, not a network transfer measurement. The existing app uses lazy imports in `src/App.jsx` and `src/pages/dashboard/DashboardRoutePage.jsx`.

Release targets are Lighthouse Performance 90+, Accessibility 95+, Best Practices 95+, with PWA install/offline checks passing. Scores have not been measured as part of this configuration, and no Lighthouse score should be claimed until a production preview is audited on the target hosting setup. Lighthouse's PWA audit category is deprecated in current Chrome guidance, so verify PWA behavior separately: valid manifest and icons, service worker registration on HTTPS, offline shell after first load, and updates to `sw.js`. Run Lighthouse against representative public, auth, and dashboard URLs on desktop and mobile; keep the reports with the release record.

## Netlify deployment

1. Set the base directory to `Frontend/client`, build command to `npm ci && npm run build`, and publish directory to `dist`.
2. Configure the production `VITE_API_URL` in the build environment. Values are public.
3. The checked-in `public/_redirects` provides the React Router fallback. `public/_headers` applies CSP, security, and cache headers. Netlify copies both files to the publish root.
4. Attach the production domain and enable its managed HTTPS certificate before enabling HSTS.
5. Deploy a preview, check deep links and headers, then promote that immutable deploy to production.

## Vercel deployment

1. Import the repository and set the project root to `Frontend/client`.
2. Use `npm ci` as install command, `npm run build` as build command, and `dist` as output directory.
3. Set only public production service URLs in the project's build environment.
4. `vercel.json` supplies the SPA rewrite and headers. Verify that existing static files and `/api/*` requests are not accidentally rewritten; API traffic should use its own origin or an explicit backend proxy rule.
5. Attach the production domain, confirm HTTPS, test a deployed preview, then promote it.

## Nginx deployment

Use [Frontend/client/deploy/nginx.conf](Frontend/client/deploy/nginx.conf) and [Frontend/client/deploy/security-headers.conf](Frontend/client/deploy/security-headers.conf). Build with the commands above and copy the contents of `dist/` to `/usr/share/nginx/html`. Install the security snippet at `/etc/nginx/snippets/app-security-headers.conf`, replace the example hostname and TLS certificate paths, and ensure the certificate is active before enabling the HTTP-to-HTTPS redirect/HSTS. Then run `nginx -t` and reload Nginx. The config serves hashed assets immutably, leaves the HTML/service worker revalidatable, sets service worker scope, and falls back to `index.html` for client routes.

## CI workflow

`.github/workflows/ci.yml` runs on pushes and pull requests: `npm ci`, ESLint, the existing unit/legacy test scripts, Vite production build, known credential-pattern scan of the build, and `npm audit --audit-level=high`. Playwright E2E is not in CI because no test backend environment is provided in this checkout. The latest audit found four moderate transitive `glob`/`minimatch` advisories in Workbox; npm's suggested fix requires a forced breaking downgrade of `vite-plugin-pwa`. CI fails on high/critical advisories; review the moderate finding and upgrade path before release rather than forcing a downgrade without compatibility validation.

## Pre-release checklist

- [ ] Backend/API and all auth flows are implemented and verified in a production-like environment.
- [ ] `.env.production` uses correct public HTTPS URLs; no secrets appear in variables or source.
- [ ] `npm ci`, `npm run lint`, `npm test`, `npm run build:report`, bundle-secret scan, and dependency audit have acceptable results.
- [ ] Review route bundle report and dependency advisories; record known exceptions.
- [ ] Test deep links, refresh, API routing, all six roles, and responsive layouts on the preview deployment.
- [ ] Confirm CSP works with API, socket, avatar, and Google Fonts origins; no unexpected CSP violations.
- [ ] Confirm HTTPS, HSTS readiness, SPA fallback, MIME types, and cache headers on HTML, hashed assets, manifest, `sw.js`, and Workbox script.
- [ ] Confirm offline shell/saved data behavior, first service-worker install, and a later service-worker update.
- [ ] Run axe checks and Lighthouse on representative desktop/mobile routes. Target Performance 90+, Accessibility 95+, Best Practices 95+; PWA checks listed above pass.
- [ ] Confirm monitoring, error reporting, backup of current deployment, and an available prior artifact.
- [ ] Approve the release only after all blocking issues are resolved or explicitly accepted.

## Rollback plan

1. Stop promoting new builds and record the deployed build identifier and time.
2. Restore the last known-good immutable frontend artifact/deployment using the host's deployment history or release pipeline. Do not rebuild old source with changed dependencies or environment values.
3. Keep the same API compatibility during rollback. If a backend change caused the incident, roll back the backend independently or deploy a compatible fix; static frontend rollback cannot undo data migrations.
4. Purge only mutable HTML/service-worker/CDN entries if stale routing or an update loop persists. Hashed assets are immutable and should remain available while cached HTML or an older service worker can reference them.
5. Verify HTTPS, deep routes, API/auth behavior, and service-worker activation against the restored version. Communicate incident status through the team's release process.
6. Preserve the failed artifact and logs, identify the cause, and rerun the pre-release checks before retrying.

## Common errors and fixes

| Symptom | Cause and fix |
| --- | --- |
| Deep route returns 404 | Apply the SPA fallback to `index.html`; ensure API paths go to the backend. |
| Old page remains after deploy | Revalidate `index.html` and service-worker scripts; keep hashed assets available and deploy atomically. |
| CSP blocks avatars/fonts/API | Add only the exact production origin to the matching CSP directive and retest. |
| Service worker does not install | Serve the app over HTTPS, serve `sw.js` as JavaScript with scope `/`, and do not cache it immutably. |
| API requests return HTML | Fix the host rewrite/proxy or set the API origin; do not send API paths through the SPA fallback. |
| Secret scan passes but a secret still leaked | The scan catches common credential formats only. Review all `VITE_*` values and built output; it cannot recognize arbitrary private values. |
| Login is unavailable | The frontend checkout has no working auth backend integration; configure and validate the real service before release. |

## Documentation checklist

- [x] Build and preview commands reflect `Frontend/client/package.json`.
- [x] Static hosting configs and cache/service-worker headers are present.
- [x] Security notes reflect current token handling and HTML rendering source.
- [x] Lighthouse targets, PWA validation method, pre-release checklist, and rollback steps are documented.
- [x] CI checks and current dependency-audit result are recorded.
