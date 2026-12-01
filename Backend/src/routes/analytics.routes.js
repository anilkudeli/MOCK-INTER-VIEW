import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { progressSchema } from '../validators/reportAnalytics.schema.js';

export function createAnalyticsRoutes({ controller, authenticate, authorize }) {
  const router = Router();
  router.get('/analytics/summary', authenticate, asyncHandler(controller.summary));
  router.get('/analytics/skills', authenticate, asyncHandler(controller.skills));
  router.get('/analytics/communication', authenticate, asyncHandler(controller.communication));
  router.get('/analytics/weak-areas', authenticate, asyncHandler(controller.weakAreas));
  router.get('/analytics/progress', authenticate, validate(progressSchema, 'query'), asyncHandler(controller.progress));
  router.get('/analytics/history', authenticate, asyncHandler(controller.history));
  router.post('/analytics/rebuild', authenticate, asyncHandler(controller.rebuild));
  router.get('/admin/analytics/overview', authenticate, authorize('admin'), asyncHandler(controller.adminOverview));
  return router;
}
