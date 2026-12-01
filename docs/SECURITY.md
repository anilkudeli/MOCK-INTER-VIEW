# MockMate AI — Security

## HTTP hardening

- Helmet sets baseline security headers.
- CORS is configured with an origin whitelist.
- JSON and URL-encoded body sizes are limited by `MAX_UPLOAD_SIZE_BYTES`.
- Compression is enabled.
- Express's powered-by header is disabled.
- A request ID is generated or validated for every request.

## MongoDB injection protection

A custom payload sanitizer recursively removes keys beginning with `$` and keys containing dots from body, params and query data. It is used because Express 5 query objects require a compatibility-safe custom implementation.

## Rate limiting

A global in-memory limiter is enabled using `RATE_LIMIT_WINDOW_MS` and `RATE_LIMIT_MAX_REQUESTS`. Authentication and AI-specific limits use `AUTH_RATE_LIMIT_MAX_REQUESTS`, `AI_RATE_LIMIT_MAX_REQUESTS`, and `AI_PER_USER_DAILY_LIMIT`. The in-memory global limiter is per process and is not a distributed limiter.

## Secrets and logging

Pino redacts passwords, password hashes, access/refresh tokens, API keys, authorization headers and JWT/SMTP secrets. Production 5xx responses do not expose stack traces. Audit entries must exclude raw tokens and password values.

## Phase 3 authentication controls

- Passwords are bcrypt-hashed with configurable cost; password hashes use `select:false`.
- Access tokens are short-lived and refresh tokens are JWTs stored only as SHA-256 hashes.
- Refresh-token rotation is enforced. Reuse of a revoked refresh token revokes the entire token family.
- Logout, password changes and password resets revoke active sessions.
- Verification and reset tokens are random, stored as hashes, expiry-bound and single-use.
- Login uses generic invalid-email/password responses, and forgot-password responses do not reveal account existence.
- Failed logins increment counters and can activate a lockout until `AUTH_LOCKOUT_MINUTES` expires.
- Authentication routes have a dedicated rate limiter.
- Audit events record actor, action, resource, IP and outcome without raw credentials or tokens.
- The email service captures messages in test mode and reports SMTP as not configured instead of falsely claiming delivery.

## Phase 4 ownership controls

- Every user subresource route requires authentication and resolves only from `req.user.id`.
- Parent and subresource operations never accept another user's ID as a route ownership bypass.
- Admin routes require both authentication and `authorize('admin')`.
- PasswordHash is excluded from admin/user serialization.
- Suspended and deleted users are rejected by authentication or user lookup.
- Soft deletion is a status change, never a public hard-delete response.
- Admin status, role and delete operations are audit-logged.

## Phase 6 AI controls

- Cloud API keys remain in environment variables and are never returned or logged.
- Provider logs store provider name, model and prompt method only.
- Ollama/cloud adapters use bounded HTTP timeouts and retries.
- Provider JSON is parsed and validated with Zod before use.
- Untrusted resume text and answers are delimited and prompt-injection instructions are added; model output remains untrusted.
- AI status is authenticated and AI test is admin-only.
- AI endpoints enforce global and configurable per-user daily limits.

## Phase 11 offline and synchronization controls

- Local and cloud MongoDB URIs are configured separately. Explicit offline mode does not connect to or probe cloud services.
- Auto mode probes the cloud MongoDB with a timeout and requires two consecutive successes/failures before switching. Admin mode override is available only in auto mode and cannot select a database that is not connected/reachable.
- Local JWT issuer/audience and signing secret are distinct. Authentication checks the token's storage claim against the active mode to prevent cross-store user-id collisions.
- Password hashes are copied to the local credential cache only after successful online password authentication; raw passwords/tokens/secrets are excluded from sync payloads and logs.
- Sync endpoints require authentication, validate operation structure and entity field allowlists, enforce device ownership and user-scoped document/conflict queries, and are covered by the global rate limiter.
- Stable operation ids are unique; replay is idempotent. Version mismatch creates a conflict rather than overwriting the newer remote record. Deletion is represented by a tombstone.
- A standalone MongoDB-safe embedded outbox is written atomically with document `save`, `findOneAndUpdate`, and `updateOne`; it is materialized to the operations collection idempotently. `updateMany`, direct collection writes, and hard deletes are not covered and must not be used for syncable records.
- Resume metadata/checksum may sync, but file bytes and all audio are device-local. Local secrets, refresh tokens, and system settings are never sync payloads.

The local database, cached credential verifier, and local JWT secret remain inside the device trust boundary; local-account creation is not automatically provisioned to cloud yet. The sync receiver currently stores normalized `SyncDocument` records rather than hydrating existing cloud domain collections. Do not treat this partial domain convergence as a production-ready multi-device sync guarantee.

## Phase 5 upload controls

- Resume uploads accept only PDF or DOCX by original extension, declared MIME type and file magic bytes.
- Double extensions, path separators, zero-byte files, oversize files and invalid/missing magic bytes are rejected.
- Stored names are random UUIDs and files are written outside public static paths with owner-only private download routes.
- SHA-256 checksums are recorded. Replacement and delete operations remove the private file.
- Download, edit, reparse and delete are ownership-checked against `req.user.id`.
- A malware-scanning hook is not deployed yet. Production installations must integrate an approved scanner before public/file-bearing traffic.
- Orphan cleanup removes private files that have no active Resume record.
- Parsed resume fields are explicitly marked as extracted and potentially inaccurate. AI-assisted enrichment remains disabled until Phase 6.

## Remaining security work

Malware scanning is not deployed; production installations must integrate an approved scanner before accepting user files. The offline/cloud sync limitations listed in [OFFLINE_ONLINE_ARCHITECTURE.md](./OFFLINE_ONLINE_ARCHITECTURE.md) remain open, particularly cloud-domain hydration, account-link handling, and remote HTTP sync transport.

## Phase 12 authorization review

The route-by-route inventory is in [ENDPOINT_AUTHORIZATION.md](./ENDPOINT_AUTHORIZATION.md). System settings now require authentication plus the admin role; keys are validated. Local access and refresh JWTs use different secrets and token types. Logout, session deletion, password changes, password reset, and account deactivation invalidate access tokens using a persisted token version. Audit-write failures are logged and surfaced rather than silently ignored.

The security review found and the current changes closed the unauthenticated system-settings access, local refresh/access token confusion, and lack of immediate access-token invalidation. Verify these controls with `npm test -- tests/api/foundation.test.js tests/api/auth.test.js tests/unit/auth.test.js`. `npm audit --json` reported no known vulnerabilities in the installed dependency tree at review time.
