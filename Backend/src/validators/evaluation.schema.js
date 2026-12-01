import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier');
export const evaluationParamsSchema = z.object({ id: objectId });
export const evaluationQuestionParamsSchema = z.object({ id: objectId, qid: objectId });
export const evaluationStartSchema = z.object({ provider: z.enum(['local', 'cloud']).optional() }).transform((value) => value.provider ? { providerOverride: value.provider } : {});
export const evaluationQuestionSchema = z.object({ provider: z.enum(['local', 'cloud']).optional() }).transform((value) => value.provider ? { providerOverride: value.provider } : {});
