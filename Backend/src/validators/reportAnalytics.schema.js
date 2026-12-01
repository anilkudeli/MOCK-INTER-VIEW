import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier');
export const reportIdSchema = z.object({ id: objectId });
export const sessionReportSchema = z.object({ id: objectId });
export const compareSchema = z.object({ id: objectId, otherId: objectId });
export const reportListSchema = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) });
export const attemptsSchema = z.object({ jobRoleId: objectId.optional() });
export const progressSchema = z.object({ range: z.enum(['30d', '90d', 'year', 'all']).default('all') });
