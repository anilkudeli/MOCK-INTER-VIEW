import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authorize } from '../middleware/authorize.js';

export function createAIRoutes({ controller, authenticate, env }) {
  const router = Router();
  router.use(authenticate);
  router.get('/status', asyncHandler(controller.status));
  router.post('/test', authorize('admin'), rateLimit({ windowMs: env.RATE_LIMIT_WINDOW_MS, limit: env.AI_RATE_LIMIT_MAX_REQUESTS, standardHeaders: 'draft-8', legacyHeaders: false }), asyncHandler(controller.test));
  return router;
}
