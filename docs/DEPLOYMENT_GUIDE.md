# Deployment Guide

## Cloud profile

The cloud Compose profile runs the backend and a private, persistent MongoDB service. It has no published database port. For a managed MongoDB service, replace `CLOUD_MONGODB_URI` with the managed URI and remove the Compose MongoDB service.

```powershell
Copy-Item Backend/.env.example Backend/.env
# Fill backend secrets, CORS_ORIGINS, and provider settings in Backend/.env.
# For the bundled MongoDB service set CLOUD_MONGODB_URI to its mongodb://mongodb URI.
# Create a project-root .env with MONGO_ROOT_USERNAME and MONGO_ROOT_PASSWORD.
docker compose -f docker-compose.cloud.yml up --build -d
```

Do not expose MongoDB or AI provider credentials to the public network. Terminate TLS at a trusted reverse proxy/load balancer and use a strict CORS allowlist. The backend HTTP port must be private behind the proxy in production.

## Local/offline profile

The local profile includes a persistent local MongoDB. Ollama is optional and is enabled using the `ai` profile.

```powershell
Copy-Item Backend/.env.example Backend/.env
# Set distinct local JWT secrets and local AI model settings.
docker compose -f docker-compose.local.yml up --build -d
# To enable the optional Ollama container, set LOCAL_AI_BASE_URL=http://ollama:11434
# and LOCAL_AI_MODEL in Backend/.env, then run:
docker compose -f docker-compose.local.yml --profile ai up --build -d
docker compose -f docker-compose.local.yml exec ollama ollama pull qwen2.5:7b
```

The Ollama service may require substantial disk, RAM, and CPU/GPU resources. STT/TTS engines are not included in the Compose file; install compatible services separately and configure their URLs.

## Production checklist

- Generate independent cloud access, refresh, local access, and local refresh secrets and store them in a secret manager.
- Set `NODE_ENV=production`; validate `CORS_ORIGINS`, reverse-proxy `TRUST_PROXY`, and TLS termination.
- Keep cloud MongoDB private, authenticated, encrypted, monitored, and backed up; test restore procedures.
- Separate local and cloud database URIs. Use replica-set transactions only if a future workflow requires multi-document transactions; the documented embedded outbox is standalone-safe only for supported single-document writes.
- Restrict upload directories and database volumes to the service account; set retention, quota, and log rotation.
- Monitor `/api/v1/health/ready`, structured errors, database connectivity, AI health, queue depth, retries, and dead letters.
- Apply OS/container security updates and `npm audit`; pin the image base and dependencies through a reviewed release process.
- Use a reverse proxy with request-size limits, TLS, and rate limiting; do not publish MongoDB, Ollama, STT, or TTS ports.
- Treat offline device databases and local secrets as sensitive; use full-disk encryption and device access controls.
- Do not enable multi-device production sync until the normalized-record/domain-hydration, account-linking, and remote transport limitations are resolved.

## Verification status

Docker and Docker Compose were unavailable in the current environment, so neither profile was built or run here. Verify locally with `docker compose -f docker-compose.local.yml config`, `docker compose -f docker-compose.local.yml up --build`, and `docker compose -f docker-compose.cloud.yml config` after setting both environment files. The self-hosted cloud MongoDB service is a convenience profile, not a substitute for production-managed backups, monitoring, encryption, or access control.
