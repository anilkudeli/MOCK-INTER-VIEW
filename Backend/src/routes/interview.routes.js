import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import {
  answerSchema, createInterviewSchema, generateQuestionsSchema, interviewIdSchema,
  interviewListSchema, questionIdSchema
} from '../validators/interview.schema.js';

export function createInterviewRoutes({ controller, authenticate, env }) {
  const router = Router();
  const aiLimit = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit: env.AI_RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => ApiResponse.error(res, {
      status: 429, message: 'Too many AI requests', code: 'TOO_MANY_REQUESTS'
    })
  });
  router.use(authenticate);
  router.post('/', validate(createInterviewSchema), asyncHandler(controller.create));
  router.get('/', validate(interviewListSchema, 'query'), asyncHandler(controller.list));
  router.get('/:id/questions/next', validate(interviewIdSchema, 'params'), asyncHandler(controller.nextQuestion));
  router.get('/:id/questions', validate(interviewIdSchema, 'params'), asyncHandler(controller.questions));
  router.post('/:id/questions/generate', aiLimit, validate(interviewIdSchema, 'params'), validate(generateQuestionsSchema), asyncHandler(controller.generateQuestions));
  router.post('/:id/questions/:qid/follow-up', aiLimit, validate(questionIdSchema, 'params'), asyncHandler(controller.followUp));
  router.post('/:id/answers', validate(interviewIdSchema, 'params'), validate(answerSchema), asyncHandler(controller.submitAnswer));
  router.get('/:id/answers', validate(interviewIdSchema, 'params'), asyncHandler(controller.answers));
  router.get('/:id/progress', validate(interviewIdSchema, 'params'), asyncHandler(controller.progress));
  router.post('/:id/start', validate(interviewIdSchema, 'params'), asyncHandler(controller.start));
  router.post('/:id/pause', validate(interviewIdSchema, 'params'), asyncHandler(controller.pause));
  router.post('/:id/resume', validate(interviewIdSchema, 'params'), asyncHandler(controller.resume));
  router.post('/:id/complete', validate(interviewIdSchema, 'params'), asyncHandler(controller.complete));
  router.post('/:id/cancel', validate(interviewIdSchema, 'params'), asyncHandler(controller.cancel));
  router.get('/:id', validate(interviewIdSchema, 'params'), asyncHandler(controller.get));
  router.delete('/:id', validate(interviewIdSchema, 'params'), asyncHandler(controller.remove));
  return router;
}
