# MockMate AI — Authentication

## Access and refresh tokens

```mermaid
sequenceDiagram
  participant C as Client
  participant A as Auth API
  participant U as User Store
  participant R as Refresh Store
  C->>A: POST /register
  A->>U: Create bcrypt password and verification token hash
  A-->>C: Account created; verification required
  C->>A: POST /login
  A->>U: Verify active status and password
  A->>R: Store SHA-256 refresh-token hash
  A-->>C: Short-lived access JWT + refresh JWT
  C->>A: POST /refresh-token
  A->>R: Detect hash, expiry and revoked state
  A->>R: Revoke old row and store rotated hash
  A-->>C: New access JWT + new refresh JWT
```

- Access JWT: signed with `JWT_SECRET`, issuer/audience configured in environment.
- Refresh JWT: signed with `JWT_REFRESH_SECRET` and stored only as a SHA-256 hash.
- Refresh reuse revokes the complete `tokenFamilyId`.
- Logout revokes the supplied session or all sessions.
- Password change/reset revokes all sessions.
- Password reset and email verification values are cryptographically random and stored as hashes.

## Password and account policy

- Passwords require at least 10 characters, lowercase, uppercase, digit and special character.
- bcrypt cost is `BCRYPT_COST`.
- PasswordHash is excluded from Mongoose queries using `select:false`.
- Suspended/deleted users cannot authenticate.
- Login requires email verification.
- Failed-login counters and lockout timestamps are tracked on User.

## Authentication endpoints

| Method | Endpoint | Auth |
|---|---|---|
| POST | `/api/v1/auth/register` | public |
| POST | `/api/v1/auth/login` | public |
| POST | `/api/v1/auth/logout` | bearer |
| POST | `/api/v1/auth/logout-all` | bearer |
| POST | `/api/v1/auth/refresh-token` | refresh token |
| POST | `/api/v1/auth/forgot-password` | public |
| POST | `/api/v1/auth/reset-password` | public |
| POST | `/api/v1/auth/change-password` | bearer |
| GET | `/api/v1/auth/verify-email/:token` | public |
| POST | `/api/v1/auth/resend-verification` | public |
| GET | `/api/v1/auth/me` | bearer |
| PATCH | `/api/v1/auth/me` | bearer |
| DELETE | `/api/v1/auth/me` | bearer |
| GET | `/api/v1/auth/sessions` | bearer |
| DELETE | `/api/v1/auth/sessions/:id` | bearer |

## Offline authentication

When the effective mode is offline:

- Registration writes the bcrypt hash and user row to the local MongoDB only. Email verification/email delivery is not required; the response explicitly reports `verificationRequired: false`.
- Login verifies bcrypt locally, applies the usual lockout policy, and writes refresh-token hashes to the local refresh-token collection.
- Access JWTs use `LOCAL_JWT_SECRET`; refresh JWTs use the distinct `LOCAL_JWT_REFRESH_SECRET`. Both use `LOCAL_JWT_ISSUER=mockmate-local` and `LOCAL_JWT_AUDIENCE=mockmate-local-api`. Tokens carry separate access/refresh types and store claims; middleware rejects type/store mismatches.
- Local access tokens are capped at one day; offline refresh tokens are capped at seven days. Configure `OFFLINE_REFRESH_TTL_SECONDS` lower if desired.
- Logout/session revocation and password changes increment an account token version; authentication checks it against the persisted version so outstanding access tokens are invalidated immediately.
- On a successful online password login, the existing bcrypt hash and stable cloud user `_id` are copied to the local user store as an offline credential cache. A local email collision with a different identity is not overwritten; the cache operation is logged as incomplete.
- A cloud-account user who has never logged in successfully on this device has no local credential and cannot log in offline.

Offline registration creates a local-only identity. Automatic cloud account creation and explicit email-collision/account-link resolution during first sync are not implemented yet; an offline-created account must not be assumed to exist in the cloud. See the limitations in [OFFLINE_ONLINE_ARCHITECTURE.md](./OFFLINE_ONLINE_ARCHITECTURE.md).

**Trade-off:** the local bcrypt verifier, refresh-token hashes and user data are sensitive device data. A device administrator/malware can copy them or steal `LOCAL_JWT_SECRET`; offline revocation cannot reach a disconnected device. Use full-disk encryption, OS account permissions, unique per-device local secrets, and short offline token lifetimes. Credential bootstrap transfers only a bcrypt hash between the backend and its local MongoDB; it never exposes or transmits the raw password to the local cache.

After upgrading to separate local access and refresh secrets, existing offline refresh sessions signed with the previous shared secret cannot be refreshed; affected users must sign in again locally. Keep a safe backup of the local database before upgrading.
