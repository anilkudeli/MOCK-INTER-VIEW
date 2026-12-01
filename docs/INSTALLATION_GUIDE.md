# MockMate AI — Installation Guide

## Prerequisites

- Node.js 24.x (development environment)
- npm 11.x
- MongoDB 7+ for local or cloud operation
- Optional: Ollama or compatible local AI service
- Optional: SMTP service

Node and package versions may be pinned more strictly after Phase 12 verification.

## Backend setup

```powershell
cd Backend
npm ci
Copy-Item ..\.env.example .env
npm run dev
```

On Linux/macOS:

```bash
cd Backend
npm ci
cp ../.env.example .env
npm run dev
```

## Environment variables

| Variable | Purpose | Example shape |
|---|---|---|
| `NODE_ENV` | Runtime environment | `development`, `test`, `production` |
| `PORT` | HTTP listener | `5000` |
| `APP_MODE` | Storage/provider mode | `online`, `offline`, `auto` |
| `MONGODB_URI` | General MongoDB fallback | MongoDB URI |
| `LOCAL_MONGODB_URI` | Local/offline database | MongoDB URI |
| `CLOUD_MONGODB_URI` | Online/cloud database | MongoDB URI |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | Cloud token signing | high-entropy secret, 32+ characters |
| `LOCAL_JWT_SECRET`, `LOCAL_JWT_REFRESH_SECRET` | Offline access and refresh token signing | distinct high-entropy secrets |
| `JWT_*_TTL_SECONDS`, `LOCAL_*_TTL_SECONDS` | Token lifetimes | positive integer seconds |
| `CORS_ORIGINS` | Browser origin whitelist | comma-separated origins |
| `LOG_LEVEL` | Pino log threshold | `debug`, `info`, `warn`, `error` |
| `LOCAL_AI_*`, `CLOUD_AI_*` | Local/cloud AI provider settings | URL, model, API key |
| `UPLOAD_DIRECTORY`, `*_MAX_SIZE_BYTES` | Private file storage and limits | filesystem path and bytes |
| `RATE_LIMIT_*`, `AUTH_RATE_LIMIT_*`, `AI_*` | Global and domain limits | positive integer milliseconds/counts |
| `MAX_CONCURRENT_INTERVIEW_SESSIONS` | Maximum active interview sessions per user | positive integer |
| `INTERVIEW_STALE_MINUTES` | Inactivity threshold for interview expiry | positive integer minutes |
| `SMTP_*`, `EMAIL_*` | Email delivery and reset/verification TTL | SMTP settings and minutes |
| `SYNC_*` | Sync batching, retries and scheduling | positive integer sizes/milliseconds |
| `SWAGGER_ENABLED` | Swagger UI toggle | `true` or `false` |

No real secret or credential belongs in `.env.example`.
Blank optional values in the template are treated as unset, allowing mode-specific values to default or be validated only when needed. Required secrets for the selected mode must still be filled.

The grouped provider/upload variables are `LOCAL_AI_BASE_URL`, `LOCAL_AI_MODEL`, `AI_REQUEST_TIMEOUT_MS`, `AI_MAX_RETRIES`, `CLOUD_AI_BASE_URL`, `CLOUD_AI_API_KEY`, `CLOUD_AI_MODEL`; `LOCAL_STT_BASE_URL`, `LOCAL_STT_MODEL`, `LOCAL_TTS_BASE_URL`, `LOCAL_TTS_MODEL`, `CLOUD_STT_BASE_URL`, `CLOUD_STT_API_KEY`, `CLOUD_STT_MODEL`, `CLOUD_TTS_BASE_URL`, `CLOUD_TTS_API_KEY`, `CLOUD_TTS_MODEL`; `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, `EMAIL_VERIFICATION_TTL_MINUTES`, `PASSWORD_RESET_TTL_MINUTES`; `UPLOAD_DIRECTORY`, `MAX_UPLOAD_SIZE_BYTES`, `MAX_AUDIO_DURATION_SECONDS`, `RESUME_MAX_SIZE_BYTES`, `VOICE_MAX_SIZE_BYTES`, `VOICE_USER_QUOTA_BYTES`, `ALLOWED_AUDIO_FORMATS`, `ALLOWED_AUDIO_MIME_TYPES`, `FFPROBE_PATH`, `VOICE_TRANSCRIPTION_TIMEOUT_MS`, `VOICE_TTS_TIMEOUT_MS`, `FILE_RETENTION_DAYS`; `SYNC_PUSH_BATCH_SIZE`, `SYNC_PULL_BATCH_SIZE`, `SYNC_MAX_ATTEMPTS`, `SYNC_RETRY_BASE_MS`, `SYNC_RETRY_MAX_MS`, `SYNC_JOB_INTERVAL_MS`, `SYNC_CONNECTIVITY_TIMEOUT_MS`; plus `AUTH_MAX_FAILED_ATTEMPTS`, `AUTH_LOCKOUT_MINUTES`, `AI_RATE_LIMIT_MAX_REQUESTS`, `AI_PER_USER_DAILY_LIMIT`, `TRUST_PROXY`, `MONGODB_CONNECT_TIMEOUT_MS`, and `PORT`.

## Required startup choices

Set `APP_MODE` explicitly:

- `offline`: require `LOCAL_MONGODB_URI`, `LOCAL_JWT_SECRET`, and `LOCAL_JWT_REFRESH_SECRET`; cloud services are not required.
- `online`: require `CLOUD_MONGODB_URI` or `MONGODB_URI`.
- `auto`: configure local storage for offline fallback and cloud storage for synchronization. Connectivity uses two consecutive probes to avoid flapping; if only one URI is configured, auto mode cannot provide both stores.

The server fails fast if environment validation fails. `LOCAL_JWT_SECRET`, `LOCAL_JWT_REFRESH_SECRET`, `JWT_SECRET`, and `JWT_REFRESH_SECRET` must be distinct high-entropy values of at least 32 characters. `.env.example` contains variable names only and must never contain real secrets. Generate secrets with Node:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Run this separately for each signing secret; do not reuse the value across stores/devices.

## MongoDB

Local MongoDB example:

```text
LOCAL_MONGODB_URI=mongodb://127.0.0.1:27017/mockmate_local
```

Cloud MongoDB example:

```text
CLOUD_MONGODB_URI=mongodb+srv://<credentials>@cluster.example/mockmate_cloud
```

Never point local and cloud variable names at the same database. Local and cloud data are intentionally separate.
For the self-hosted cloud Compose profile, use an authenticated URI such as `mongodb://<url-encoded-user>:<url-encoded-password>@mongodb:27017/mockmate_cloud?authSource=admin`; set matching root credentials in the project-root Compose `.env`.

## Health checks

- Liveness: `GET /api/v1/health`
- Readiness: `GET /api/v1/health/ready`
- Swagger: `GET /api/docs`

The readiness AI field reports configured provider reachability; it can remain `not_configured` when no AI endpoint/model is configured.

## MongoDB memory tests

Tests use `mongodb-memory-server` and do not require a system MongoDB installation for the foundation suite.

## Offline voice engine setup (Phase 9)

Configure one local STT and/or TTS HTTP service:

```text
LOCAL_STT_BASE_URL=http://127.0.0.1:8001
LOCAL_STT_MODEL=<model-name>
LOCAL_TTS_BASE_URL=http://127.0.0.1:8002
LOCAL_TTS_MODEL=<voice-model-name>
VOICE_MAX_SIZE_BYTES=25000000
VOICE_USER_QUOTA_BYTES=250000000
MAX_AUDIO_DURATION_SECONDS=600
ALLOWED_AUDIO_FORMATS=wav,mp3,webm,ogg,m4a
ALLOWED_AUDIO_MIME_TYPES=audio/wav,audio/x-wav,audio/mpeg,audio/webm,audio/ogg,audio/mp4
FFPROBE_PATH=C:\ffmpeg\bin\ffprobe.exe
FILE_RETENTION_DAYS=30
```

A compatible STT service must expose `POST /v1/audio/transcriptions` as multipart with a `file` field. A compatible TTS service must expose `POST /v1/audio/speech` with JSON `{ "model", "input", "response_format" }` and return audio bytes.

Example Whisper-compatible local setup: run Whisper/Faster-Whisper behind an OpenAI-compatible HTTP server, or use a service that implements the documented endpoint. Example Piper setup: run a Piper HTTP wrapper that forwards JSON speech requests to Piper and returns MP3/WAV bytes.

If real local engines are not running, STT/TTS remain honestly unconfigured and return `failed/not configured` status rather than synthetic success. Optional `FFPROBE_PATH` improves duration verification; without ffprobe, declared duration is accepted within the configured limit.

## Local MongoDB and Ollama by operating system

### Windows

1. Install MongoDB Community Server using the official Windows MSI and select the Windows service option. Verify with `Get-Service MongoDB` (start it from Services if stopped).
2. Use `LOCAL_MONGODB_URI=mongodb://127.0.0.1:27017/mockmate_local`.
3. Install Ollama using the official Windows installer from [ollama.com/download](https://ollama.com/download).
4. In PowerShell, run `ollama pull qwen2.5:7b`; verify the service with `ollama list` and `Invoke-RestMethod http://127.0.0.1:11434/api/tags`.

### macOS

1. Install MongoDB Community Server using the official MongoDB Homebrew tap instructions. Start the versioned service with `brew services start mongodb-community@8.0` (use the package version installed on the machine).
2. Use `LOCAL_MONGODB_URI=mongodb://127.0.0.1:27017/mockmate_local`.
3. Install Ollama from the official macOS installer or `brew install --cask ollama`, then run `ollama pull qwen2.5:7b`.
4. Confirm the local endpoint is listening at `http://127.0.0.1:11434`.

### Linux (Ubuntu/Debian)

1. Install the MongoDB Community Server version supported by your distribution using the official MongoDB installation guide. Start/enable its system service with `sudo systemctl enable --now mongod`; check `systemctl status mongod`.
2. Use `LOCAL_MONGODB_URI=mongodb://127.0.0.1:27017/mockmate_local`.
3. Follow the official Linux installation instructions at [ollama.com/download/linux](https://ollama.com/download/linux), then run `ollama pull qwen2.5:7b`.
4. Confirm the local endpoint is listening at `http://127.0.0.1:11434`.

Set `LOCAL_AI_BASE_URL=http://127.0.0.1:11434` and `LOCAL_AI_MODEL=qwen2.5:7b`. Model choice is hardware-dependent; a smaller quantized model may be needed on memory-limited devices. Ollama/model availability is not assumed during application startup.

## Phase 11 tests and sync status

`GET /api/v1/system/mode` reports the effective mode and database reachability. Sync endpoints are documented in [API_DOCUMENTATION.md](./API_DOCUMENTATION.md). Run `cd Backend; npm test` and `npm run test:e2e:sync` for the two-independent-memory-database verification. Synchronization currently persists normalized `SyncDocument` records; full hydration into domain collections and offline-created account registration remain limitations documented in [OFFLINE_ONLINE_ARCHITECTURE.md](./OFFLINE_ONLINE_ARCHITECTURE.md).
