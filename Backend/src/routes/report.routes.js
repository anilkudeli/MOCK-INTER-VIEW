import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { reportIdSchema, sessionReportSchema, compareSchema, reportListSchema, attemptsSchema } from '../validators/reportAnalytics.schema.js';

export function createReportRoutes({ controller, authenticate }) {
  const router = Router();
  router.get('/reports', authenticate, validate(reportListSchema, 'query'), asyncHandler(controller.list));
  router.get('/reports/attempts', authenticate, validate(attemptsSchema, 'query'), asyncHandler(controller.attempts));
  router.get('/reports/:id/compare/:otherId', authenticate, validate(compareSchema, 'params'), asyncHandler(controller.compare));
  router.get('/reports/:id/pdf', authenticate, validate(reportIdSchema, 'params'), asyncHandler(controller.pdf));
  router.get('/reports/:id', authenticate, validate(reportIdSchema, 'params'), asyncHandler(controller.get));
  router.get('/interviews/:id/report', authenticate, validate(sessionReportSchema, 'params'), asyncHandler(controller.forSession));
  router.post('/interviews/:id/report', authenticate, validate(sessionReportSchema, 'params'), asyncHandler(controller.generate));
  return router;
}
