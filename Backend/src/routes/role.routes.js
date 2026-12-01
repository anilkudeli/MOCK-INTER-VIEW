import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authorize } from '../middleware/authorize.js';
import { roleListSchema, roleIdSchema, roleCreateSchema, roleUpdateSchema, adminRoleUpdateSchema } from '../validators/role.schema.js';

export function createRoleRoutes({ controller, authenticate }) {
  const router = Router();
  router.get('/experience-levels', asyncHandler(controller.experienceLevels));
  router.get('/', validate(roleListSchema, 'query'), asyncHandler(controller.list));
  router.get('/:id', validate(roleIdSchema, 'params'), asyncHandler(controller.get));
  router.post('/', authenticate, validate(roleCreateSchema), asyncHandler(controller.create));
  router.patch('/:id', authenticate, validate(roleIdSchema, 'params'), validate(roleUpdateSchema), asyncHandler(controller.update));
  router.delete('/:id', authenticate, validate(roleIdSchema, 'params'), asyncHandler(controller.delete));
  router.patch('/:id/admin', authenticate, authorize('admin'), validate(roleIdSchema, 'params'), validate(adminRoleUpdateSchema), asyncHandler(controller.adminUpdate));
  return router;
}
