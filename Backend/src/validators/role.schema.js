import { z } from 'zod';

export const roleListSchema = z.object({ search: z.string().trim().max(100).optional(), category: z.string().trim().max(100).optional(), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) });
export const roleIdSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid role id') });
export const experienceLevelsSchema = z.object({});
export const roleCreateSchema = z.object({
  title: z.string().trim().min(2).max(150),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(150),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().max(2000).default('').optional(),
  defaultSkills: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(100).default([]),
  supportedExperienceLevels: z.array(z.enum(['Fresher','Entry Level','Intermediate','Experienced'])).min(1).max(4)
});
export const roleUpdateSchema = roleCreateSchema.partial();
export const adminRoleUpdateSchema = roleCreateSchema.partial().extend({ isActive: z.boolean().optional() });
