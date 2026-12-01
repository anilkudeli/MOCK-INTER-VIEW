import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';

const deviceSchema = z.object({
  deviceId: z.string().min(1).max(128),
  name: z.string().trim().max(100).optional()
}).strict();

const pushSchema = z.object({ operations: z.array(z.unknown()).min(1) }).strict();
const resolveSchema = z.object({
  resolution: z.enum(['keep_local', 'keep_remote', 'merge']),
  mergedPayload: z.record(z.string(), z.unknown()).optional()
}).strict();

export function createSyncRoutes({ service, authenticate }) {
  const router = Router();
  router.use(authenticate);
  router.post('/devices', validate(deviceSchema), asyncHandler(async (req, res) => ApiResponse.success(res, {
    status: 201,
    message: 'Sync device registered',
    data: await service.registerDevice(req.user.id, req.body)
  })));
  router.post('/push', validate(pushSchema), asyncHandler(async (req, res) => ApiResponse.success(res, {
    message: 'Sync batch processed',
    data: await service.push(req.user.id, req.body.operations)
  })));
  router.get('/pull', asyncHandler(async (req, res) => ApiResponse.success(res, {
    message: 'Sync changes retrieved',
    data: await service.pull(req.user.id, req.query.since)
  })));
  router.get('/status', asyncHandler(async (req, res) => ApiResponse.success(res, {
    message: 'Sync status retrieved',
    data: await service.status(req.user.id)
  })));
  router.get('/conflicts', asyncHandler(async (req, res) => ApiResponse.success(res, {
    message: 'Sync conflicts retrieved',
    data: await service.conflicts(req.user.id)
  })));
  router.post('/conflicts/:id/resolve', validate(resolveSchema), asyncHandler(async (req, res) => ApiResponse.success(res, {
    message: 'Sync conflict resolved',
    data: await service.resolveConflict(req.user.id, req.params.id, req.body.resolution, req.body.mergedPayload)
  })));
  router.post('/retry', asyncHandler(async (req, res) => ApiResponse.success(res, {
    message: 'Failed sync operations scheduled for retry',
    data: await service.retry(req.user.id)
  })));
  return router;
}
