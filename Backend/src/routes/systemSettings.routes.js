import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { authorize } from '../middleware/authorize.js';

export function createSystemSettingsRoutes(service, authenticate) {
  if (typeof authenticate !== 'function') throw new TypeError('System settings routes require authentication middleware');
  const router = Router();
  const keyParams = validate(z.object({ key: z.string().trim().min(1).max(100).regex(/^[a-z0-9_.-]+$/) }), 'params');
  router.use(authenticate, authorize('admin'));
  router.get('/', asyncHandler(async (req, res) => ApiResponse.success(res, { data: await service.list(), message: 'System settings retrieved' })));
  router.get('/:key', keyParams, asyncHandler(async (req, res) => ApiResponse.success(res, { data: await service.get(req.params.key), message: 'System setting retrieved' })));
  router.put('/:key', keyParams, validate(z.object({ value: z.unknown(), isSecret: z.boolean().optional(), valueSchema: z.record(z.string(), z.unknown()).optional() })), asyncHandler(async (req, res) => {
    const setting = await service.set(req.params.key, req.body.value, { isSecret: req.body.isSecret, valueSchema: req.body.valueSchema, updatedBy: req.user?.id });
    ApiResponse.success(res, { status: 200, data: setting, message: 'System setting saved' });
  }));
  router.delete('/:key', keyParams, asyncHandler(async (req, res) => ApiResponse.success(res, { data: await service.remove(req.params.key), message: 'System setting deleted' })));
  return router;
}
