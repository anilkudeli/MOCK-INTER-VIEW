import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { updateProfileSchema, skillSchema, educationSchema, experienceSchema, preferencesSchema, targetRolesSchema, subResourceIdSchema, historyQuerySchema } from '../validators/user.schema.js';

export function createUserRoutes({ controller, authenticate }) {
  const router = Router();
  router.use(authenticate);
  router.get('/me/profile', asyncHandler(controller.getProfile));
  router.patch('/me/profile', validate(updateProfileSchema), asyncHandler(controller.updateProfile));
  router.get('/skills/catalog', asyncHandler(controller.catalogSkills));
  router.get('/me/skills', asyncHandler(controller.listSkills));
  router.post('/me/skills', validate(skillSchema), asyncHandler(controller.addSkill));
  router.patch('/me/skills/:id', validate(subResourceIdSchema, 'params'), validate(skillSchema), asyncHandler(controller.updateSkill));
  router.delete('/me/skills/:id', validate(subResourceIdSchema, 'params'), asyncHandler(controller.deleteSkill));
  router.get('/me/education', asyncHandler(controller.listEducation));
  router.post('/me/education', validate(educationSchema), asyncHandler(controller.addEducation));
  router.patch('/me/education/:id', validate(subResourceIdSchema, 'params'), validate(educationSchema), asyncHandler(controller.updateEducation));
  router.delete('/me/education/:id', validate(subResourceIdSchema, 'params'), asyncHandler(controller.deleteEducation));
  router.get('/me/experience', asyncHandler(controller.listExperience));
  router.post('/me/experience', validate(experienceSchema), asyncHandler(controller.addExperience));
  router.patch('/me/experience/:id', validate(subResourceIdSchema, 'params'), validate(experienceSchema), asyncHandler(controller.updateExperience));
  router.delete('/me/experience/:id', validate(subResourceIdSchema, 'params'), asyncHandler(controller.deleteExperience));
  router.put('/me/preferences', validate(preferencesSchema), asyncHandler(controller.updatePreferences));
  router.put('/me/target-roles', validate(targetRolesSchema), asyncHandler(controller.updateTargetRoles));
  router.get('/me/interviews', validate(historyQuerySchema, 'query'), asyncHandler(controller.history));
  return router;
}
