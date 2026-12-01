import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier');
const questionParams = z.object({ id: objectId, qid: objectId });
const audioParams = z.object({ id: objectId });
const transcriptionParams = z.object({ id: objectId });
const correctionSchema = z.object({ text: z.string().trim().min(1).max(20000) });

export function createVoiceRoutes({ controller, authenticate, env }) {
  const router = Router();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.VOICE_MAX_SIZE_BYTES, files: 1 } });
  router.post('/interviews/:id/questions/:qid/audio-answer', authenticate, upload.single('audio'), validate(questionParams, 'params'), asyncHandler(controller.uploadAnswer));
  router.get('/interviews/:id/questions/:qid/audio', authenticate, validate(questionParams, 'params'), asyncHandler(controller.questionAudio));
  router.get('/audio/:id', authenticate, validate(audioParams, 'params'), asyncHandler(controller.stream));
  router.delete('/audio/:id', authenticate, validate(audioParams, 'params'), asyncHandler(controller.remove));
  router.get('/transcriptions/:id', authenticate, validate(transcriptionParams, 'params'), asyncHandler(controller.transcription));
  router.post('/transcriptions/:id/retry', authenticate, validate(transcriptionParams, 'params'), asyncHandler(controller.retry));
  router.patch('/transcriptions/:id', authenticate, validate(transcriptionParams, 'params'), validate(correctionSchema), asyncHandler(controller.correct));
  return router;
}
