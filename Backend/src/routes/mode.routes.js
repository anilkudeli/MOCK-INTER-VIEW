import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { authorize } from '../middleware/authorize.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';

export function createModeRoutes({ modeManager, authenticate }) {
  const router = Router();
  router.get('/', asyncHandler(async (_req, res) => ApiResponse.success(res, {
    message: 'Operating mode retrieved',
    data: modeManager.status()
  })));
  router.put('/', authenticate, authorize('admin'), validate(z.object({ mode: z.enum(['online', 'offline', 'auto']) })), asyncHandler(async (req, res) => ApiResponse.success(res, {
    message: 'Operating mode override updated',
    data: modeManager.setOverride(req.body.mode)
  })));
  return router;
}
