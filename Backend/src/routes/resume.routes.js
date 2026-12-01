import { Router } from 'express';
import multer from 'multer';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { resumeIdSchema, resumeEditSchema } from '../validators/resume.schema.js';

export function createResumeRoutes({ controller, authenticate, env }) {
  const router = Router();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.RESUME_MAX_SIZE_BYTES, files: 1 } });
  router.use(authenticate);
  router.post('/', upload.single('resume'), asyncHandler(controller.upload));
  router.get('/', asyncHandler(controller.list));
  router.get('/:id', validate(resumeIdSchema, 'params'), asyncHandler(controller.get));
  router.get('/:id/download', validate(resumeIdSchema, 'params'), asyncHandler(controller.download));
  router.put('/:id', validate(resumeIdSchema, 'params'), upload.single('resume'), validate(resumeEditSchema), asyncHandler(controller.replace));
  router.patch('/:id/primary', validate(resumeIdSchema, 'params'), asyncHandler(controller.primary));
  router.delete('/:id', validate(resumeIdSchema, 'params'), asyncHandler(controller.delete));
  router.post('/:id/reparse', validate(resumeIdSchema, 'params'), asyncHandler(controller.reparse));
  router.post('/:id/questions/generate', validate(resumeIdSchema, 'params'), asyncHandler(controller.generateQuestions));
  return router;
}
