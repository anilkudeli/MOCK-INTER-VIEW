# Endpoint Authorization Matrix

Generated from route registrations. Controller/repository ownership checks must remain tested; a mounted authentication middleware alone is not proof of resource ownership. Route inventory count: 124 operations.

| Method | Endpoint | Required access | Authorization boundary |
|---|---|---|---|
| GET | `/admin/analytics/overview` | Admin | Authentication plus admin role; controller scopes administrative data. |
| GET | `/admin/users` | Admin | Authentication plus admin role; controller scopes administrative data. |
| DELETE | `/admin/users/:id` | Admin | Authentication plus admin role; controller scopes administrative data. |
| GET | `/admin/users/:id` | Admin | Authentication plus admin role; controller scopes administrative data. |
| PATCH | `/admin/users/:id/activate` | Admin | Authentication plus admin role; controller scopes administrative data. |
| PATCH | `/admin/users/:id/role` | Admin | Authentication plus admin role; controller scopes administrative data. |
| PATCH | `/admin/users/:id/suspend` | Admin | Authentication plus admin role; controller scopes administrative data. |
| GET | `/ai/status` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/ai/test` | Admin | Authentication plus admin role; rate limited. |
| GET | `/analytics/communication` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/analytics/history` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/analytics/progress` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/analytics/rebuild` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/analytics/skills` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/analytics/summary` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/analytics/weak-areas` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| DELETE | `/audio/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/audio/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/auth/change-password` | Authenticated user | Authentication; identity comes from the token; session operations are scoped to that user. |
| POST | `/auth/forgot-password` | Public | Credential/token endpoint; rate limited and input validated where applicable. |
| POST | `/auth/login` | Public | Credential/token endpoint; rate limited and input validated where applicable. |
| POST | `/auth/logout` | Authenticated user | Authentication; identity comes from the token; session operations are scoped to that user. |
| POST | `/auth/logout-all` | Authenticated user | Authentication; identity comes from the token; session operations are scoped to that user. |
| DELETE | `/auth/me` | Authenticated user | Authentication; identity comes from the token; session operations are scoped to that user. |
| GET | `/auth/me` | Authenticated user | Authentication; identity comes from the token; session operations are scoped to that user. |
| PATCH | `/auth/me` | Authenticated user | Authentication; identity comes from the token; session operations are scoped to that user. |
| POST | `/auth/refresh-token` | Public | Credential/token endpoint; rate limited and input validated where applicable. |
| POST | `/auth/register` | Public | Credential/token endpoint; rate limited and input validated where applicable. |
| POST | `/auth/resend-verification` | Public | Credential/token endpoint; rate limited and input validated where applicable. |
| POST | `/auth/reset-password` | Public | Credential/token endpoint; rate limited and input validated where applicable. |
| GET | `/auth/sessions` | Authenticated user | Authentication; identity comes from the token; session operations are scoped to that user. |
| DELETE | `/auth/sessions/:id` | Authenticated user | Authentication; identity comes from the token; session operations are scoped to that user. |
| GET | `/auth/verify-email/:token` | Public | Credential/token endpoint; rate limited and input validated where applicable. |
| POST | `/evaluation/:id/evaluate` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/evaluation/:id/evaluation` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/evaluation/:id/evaluation/status` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/evaluation/:id/questions/:qid/evaluate` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/evaluation/:id/questions/:qid/evaluation` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/evaluation/:id/re-evaluate` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/evaluation/rubric` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/health` | Public | Health/mode status only; contains no user data. |
| GET | `/health/ready` | Public | Health/mode status only; contains no user data. |
| GET | `/interviews` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| DELETE | `/interviews/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/interviews/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/interviews/:id/answers` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews/:id/answers` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews/:id/cancel` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews/:id/complete` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews/:id/evaluate` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/interviews/:id/evaluation` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/interviews/:id/evaluation/status` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews/:id/pause` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/interviews/:id/progress` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/interviews/:id/questions` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/interviews/:id/questions/:qid/audio` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews/:id/questions/:qid/audio-answer` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews/:id/questions/:qid/evaluate` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/interviews/:id/questions/:qid/evaluation` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews/:id/questions/:qid/follow-up` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews/:id/questions/generate` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/interviews/:id/questions/next` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews/:id/re-evaluate` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/interviews/:id/report` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews/:id/report` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews/:id/resume` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/interviews/:id/start` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/interviews/rubric` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/job-roles` | Public | Public role catalog/read operation. |
| POST | `/job-roles` | Authenticated user | Authentication; mutations use caller identity and owner/admin checks. |
| DELETE | `/job-roles/:id` | Authenticated user | Authentication; mutations use caller identity and owner/admin checks. |
| GET | `/job-roles/:id` | Public | Public role catalog/read operation. |
| PATCH | `/job-roles/:id` | Authenticated user | Authentication; mutations use caller identity and owner/admin checks. |
| PATCH | `/job-roles/:id/admin` | Admin | Authentication plus admin role. |
| GET | `/job-roles/experience-levels` | Public | Public role catalog/read operation. |
| GET | `/reports` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/reports/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/reports/:id/compare/:otherId` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/reports/:id/pdf` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/reports/attempts` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/resumes` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/resumes` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| DELETE | `/resumes/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/resumes/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| PUT | `/resumes/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/resumes/:id/download` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| PATCH | `/resumes/:id/primary` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/resumes/:id/questions/generate` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/resumes/:id/reparse` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/sync/conflicts` | Authenticated user | Authentication; sync operations, devices, conflicts and cursors are scoped to token user id. |
| POST | `/sync/conflicts/:id/resolve` | Authenticated user | Authentication; sync operations, devices, conflicts and cursors are scoped to token user id. |
| POST | `/sync/devices` | Authenticated user | Authentication; sync operations, devices, conflicts and cursors are scoped to token user id. |
| GET | `/sync/pull` | Authenticated user | Authentication; sync operations, devices, conflicts and cursors are scoped to token user id. |
| POST | `/sync/push` | Authenticated user | Authentication; sync operations, devices, conflicts and cursors are scoped to token user id. |
| POST | `/sync/retry` | Authenticated user | Authentication; sync operations, devices, conflicts and cursors are scoped to token user id. |
| GET | `/sync/status` | Authenticated user | Authentication; sync operations, devices, conflicts and cursors are scoped to token user id. |
| GET | `/system/mode` | Public | Health/mode status only; contains no user data. |
| PUT | `/system/mode` | Admin | Authentication plus admin role; only changes the process runtime override. |
| GET | `/system/settings` | Admin | Authentication plus admin role; validated setting key; secret values redacted. |
| DELETE | `/system/settings/:key` | Admin | Authentication plus admin role; validated setting key; secret values redacted. |
| GET | `/system/settings/:key` | Admin | Authentication plus admin role; validated setting key; secret values redacted. |
| PUT | `/system/settings/:key` | Admin | Authentication plus admin role; validated setting key; secret values redacted. |
| GET | `/transcriptions/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| PATCH | `/transcriptions/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/transcriptions/:id/retry` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/users/me/education` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/users/me/education` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| DELETE | `/users/me/education/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| PATCH | `/users/me/education/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/users/me/experience` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/users/me/experience` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| DELETE | `/users/me/experience/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| PATCH | `/users/me/experience/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/users/me/interviews` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| PUT | `/users/me/preferences` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/users/me/profile` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| PATCH | `/users/me/profile` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/users/me/skills` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| POST | `/users/me/skills` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| DELETE | `/users/me/skills/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| PATCH | `/users/me/skills/:id` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| PUT | `/users/me/target-roles` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
| GET | `/users/skills/catalog` | Authenticated owner | Authentication; service/repository must scope access by the token user id. |
