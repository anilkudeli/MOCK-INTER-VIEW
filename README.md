# MockMate AI and Employment Platform

This repository contains two application areas:

- `Frontend/client` is a React employment, job-search, training, and career-development application. It has offline browser storage, but authentication and live data are not connected to an API in this checkout.
- `Backend` is an Express/Mongoose API for MockMate AI interview practice, with online/cloud and offline/local operating modes.

The frontend and backend are documented and started separately; do not assume the frontend is integrated with the MockMate API.

## Frontend

### Quick start

```powershell
cd Frontend/client
npm ci
npm run dev
```

Other frontend commands:

```powershell
npm run build
npm run preview
npm run lint
npm test
npm run test:coverage
npm run test:e2e
```

The frontend uses Vite, React Router, Tailwind CSS, and `react-i18next`. Its offline records are stored in IndexedDB. Some screens report unavailable integration, and authentication actions currently reject with an integration-unavailable message.

## Backend

### Requirements

- Node.js 24.x and npm
- MongoDB for the selected mode
- Optional Ollama for local AI
- Optional SMTP and compatible local/cloud STT/TTS services

### Online/cloud quick start

1. Copy `Backend/.env.example` to `Backend/.env`.
2. Set `NODE_ENV=production`, `APP_MODE=online`, `CLOUD_MONGODB_URI`, `JWT_SECRET`, and `JWT_REFRESH_SECRET`. Use unique randomly generated secrets; never commit `.env`.
3. Configure `CLOUD_AI_BASE_URL`, `CLOUD_AI_API_KEY`, and `CLOUD_AI_MODEL` if online AI is required. Configure SMTP for verification/reset emails.
4. Install and start:

   ```powershell
   cd Backend
   npm ci
   npm start
   ```

5. Check `GET http://localhost:5000/api/v1/health` and `GET http://localhost:5000/api/v1/health/ready`.

For managed-cloud deployment, see [Deployment Guide](docs/DEPLOYMENT_GUIDE.md). Provide a separate cloud MongoDB database; do not point cloud and local URIs at the same database.

### Offline/local quick start

1. Install and start local MongoDB. Configure `APP_MODE=offline` and `LOCAL_MONGODB_URI=mongodb://127.0.0.1:27017/mockmate_local`.
2. Set unique `LOCAL_JWT_SECRET` and `LOCAL_JWT_REFRESH_SECRET` values. Offline users and data remain on this device until a supported sync flow is available.
3. Optional Ollama: install Ollama, run `ollama pull qwen2.5:7b`, and set `LOCAL_AI_BASE_URL=http://127.0.0.1:11434` plus `LOCAL_AI_MODEL=qwen2.5:7b`.
4. Optional offline speech: configure `LOCAL_STT_BASE_URL` and/or `LOCAL_TTS_BASE_URL` to compatible services described in the [Installation Guide](docs/INSTALLATION_GUIDE.md). Speech service/model installation is not bundled.
5. Start with `cd Backend; npm ci; npm start` and check the health endpoints above.

Backend verification commands:

```powershell
cd Backend
npm test
npm run test:coverage
npm run lint
npm run verify:api-contract
npm run test:e2e:sync
```

See the [Testing Guide](docs/TESTING_GUIDE.md) and [offline/online architecture](docs/OFFLINE_ONLINE_ARCHITECTURE.md) before treating synchronization as production-ready. The master prompt is not present in this checkout, so its exact Sections 1–13 and referenced scenario lists cannot be claimed as verified.

## Documentation

### Frontend

| Document | Covers |
| --- | --- |
| [Frontend architecture](FRONTEND_ARCHITECTURE.md) | Source layout, runtime layers, and current boundaries |
| [Component documentation](COMPONENT_DOCUMENTATION.md) | Shared component props, variants, and examples |
| [Routing documentation](ROUTING_DOCUMENTATION.md) | Public routes, role route generation, and guards |
| [API integration](API_INTEGRATION.md) | Frontend endpoint map and backend integration dependencies |
| [Authentication flow](AUTHENTICATION_FLOW.md) | Forms, context methods, route protection, and current auth limitation |
| [Offline/online guide](OFFLINE_ONLINE_GUIDE.md) | PWA cache, IndexedDB, drafts, queue, and sync behavior |
| [UI design system](UI_DESIGN_SYSTEM.md) | Tailwind tokens, shared styles, and accessibility patterns |
| [Environment setup](ENVIRONMENT_SETUP.md) | Frontend runtime variables and local setup |

### Backend

Architecture, database schema, API/Swagger, authentication, AI, deployment, offline/online operation, synchronization, security, testing, installation, and troubleshooting documentation are in [`docs/`](docs/).

## Common frontend issues

| Symptom | Cause and fix |
| --- | --- |
| `npm` cannot find `package.json` | Run frontend commands from `Frontend/client`. |
| Deep link returns a host 404 | Configure static hosting to serve `index.html` for frontend routes; keep `/api` paths routed to the API. |
| Auth or live data shows “unavailable” | The frontend is not connected to the backend in this checkout. Implement and configure the API integration; do not substitute sample data. |
| Offline queue reports handler unavailable | No production network handlers are registered yet. Register one only after its backend contract exists. |
| E2E tests are skipped | Configure the dedicated test environment described in the frontend testing documentation. |