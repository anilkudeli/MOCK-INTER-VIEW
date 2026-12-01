import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { evaluationParamsSchema, evaluationQuestionParamsSchema, evaluationStartSchema, evaluationQuestionSchema } from '../validators/evaluation.schema.js';

export function createEvaluationRoutes({ controller, authenticate }) {
  const router = Router();
  router.use(authenticate);
  router.get('/rubric', asyncHandler(controller.rubric));
  router.post('/:id/evaluate', validate(evaluationParamsSchema, 'params'), validate(evaluationStartSchema), asyncHandler(controller.startBatch));
  router.get('/:id/evaluation/status', validate(evaluationParamsSchema, 'params'), asyncHandler(controller.status));
  router.get('/:id/evaluation', validate(evaluationParamsSchema, 'params'), asyncHandler(controller.overall));
  router.post('/:id/re-evaluate', validate(evaluationParamsSchema, 'params'), validate(evaluationStartSchema), asyncHandler(controller.reevaluate));
  router.get('/:id/questions/:qid/evaluation', validate(evaluationQuestionParamsSchema, 'params'), asyncHandler(controller.question));
  router.post('/:id/questions/:qid/evaluate', validate(evaluationQuestionParamsSchema, 'params'), validate(evaluationQuestionSchema), asyncHandler(controller.evaluateQuestion));
  return router;
}
