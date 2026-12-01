import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authorize } from '../middleware/authorize.js';
import { adminListSchema, adminRoleSchema, subResourceIdSchema } from '../validators/user.schema.js';

export function createAdminRoutes({ controller, authenticate }) {
  const router = Router();
  router.use(authenticate, authorize('admin'));
  router.get('/users', validate(adminListSchema, 'query'), asyncHandler(controller.list));
  router.get('/users/:id', validate(subResourceIdSchema, 'params'), asyncHandler(controller.get));
  router.patch('/users/:id/suspend', validate(subResourceIdSchema, 'params'), asyncHandler(controller.suspend));
  router.patch('/users/:id/activate', validate(subResourceIdSchema, 'params'), asyncHandler(controller.activate));
  router.patch('/users/:id/role', validate(subResourceIdSchema, 'params'), validate(adminRoleSchema), asyncHandler(controller.changeRole));
  router.delete('/users/:id', validate(subResourceIdSchema, 'params'), asyncHandler(controller.softDelete));
  return router;
}
