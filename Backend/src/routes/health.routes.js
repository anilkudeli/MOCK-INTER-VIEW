import { Router } from 'express';
import { ApiResponse } from '../utils/apiResponse.js';

export function createHealthRoutes({ env, database, aiStatus = () => ({ status: 'not_configured', provider: null }) }) {
  const router = Router();
  router.get('/', (req, res) => ApiResponse.success(res, { message: 'Service is alive', data: { status: 'alive' } }));
  router.get('/ready', async (req, res) => {
    const db = database.status();
    const ready = Object.values(db).some((item) => item.readyState === 1);
    ApiResponse.success(res, {
      message: ready ? 'Service is ready' : 'Service is not ready',
      data: { status: ready ? 'ready' : 'degraded', mode: env.APP_MODE, databases: db, ai: await aiStatus() }
    });
  });
  return router;
}
