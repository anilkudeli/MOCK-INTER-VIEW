import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier');

export const createInterviewSchema = z.object({
  jobRoleId: objectId,
  resumeId: objectId.optional(),
  experienceLevel: z.enum(['Fresher', 'Entry Level', 'Intermediate', 'Experienced']),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  categories: z.array(z.string().trim().min(1).max(100)).min(1).max(20),
  durationMinutes: z.number().int().min(5).max(180),
  mode: z.enum(['text', 'voice']).default('text'),
  questionCount: z.number().int().min(1).max(20).default(5),
  operationId: z.string().trim().min(8).max(128)
});

export const interviewIdSchema = z.object({ id: objectId });
export const questionIdSchema = z.object({ id: objectId, qid: objectId });
export const interviewListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['created', 'in_progress', 'paused', 'completed', 'cancelled', 'expired']).optional(),
  mode: z.enum(['text', 'voice']).optional(),
  sort: z.enum(['createdAt', '-createdAt', 'updatedAt', '-updatedAt']).default('-createdAt')
});
export const generateQuestionsSchema = z.object({ count: z.number().int().min(1).max(20).optional() });
export const answerSchema = z.object({
  questionId: objectId,
  answerText: z.string().trim().min(1).max(20000),
  operationId: z.string().trim().min(8).max(128)
});
export const followUpSchema = z.object({ answerId: objectId });
