import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier');
const dateSchema = z.coerce.date();

export const updateProfileSchema = z.object({
  headline: z.string().trim().max(150).optional(),
  bio: z.string().trim().max(1000).optional(),
  phone: z.string().trim().max(30).optional(),
  location: z.string().trim().max(150).optional()
}).refine((value) => Object.keys(value).length > 0, 'At least one profile field is required');

export const skillSchema = z.object({
  skillId: objectIdSchema,
  proficiencyLevel: z.enum(['beginner', 'intermediate', 'advanced', 'expert']),
  yearsOfExperience: z.number().int().min(0).max(50).default(0)
});

export const educationSchema = z.object({
  institution: z.string().trim().min(1).max(200),
  degree: z.string().trim().min(1).max(150),
  field: z.string().trim().min(1).max(150),
  startDate: dateSchema,
  endDate: dateSchema.nullish(),
  grade: z.string().trim().max(50).default('').optional()
}).superRefine((value, ctx) => {
  if (value.endDate && value.endDate < value.startDate) ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'endDate must not be before startDate' });
});

export const experienceSchema = z.object({
  company: z.string().trim().min(1).max(200),
  title: z.string().trim().min(1).max(150),
  startDate: dateSchema,
  endDate: dateSchema.nullish(),
  description: z.string().trim().max(3000).default('').optional(),
  technologies: z.array(z.string().trim().min(1).max(100)).max(100).default([])
}).superRefine((value, ctx) => {
  if (value.endDate && value.endDate < value.startDate) ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'endDate must not be before startDate' });
});

export const preferencesSchema = z.object({
  targetRoleSlugs: z.array(z.string().trim().toLowerCase().regex(/^[a-z0-9-]+$/)).max(20).optional(),
  experienceLevel: z.enum(['Fresher', 'Entry Level', 'Intermediate', 'Experienced']).optional(),
  preferredInterviewCategories: z.array(z.string().trim().min(1).max(100)).max(30).optional(),
  dailyPracticeGoal: z.number().int().min(1).max(24).optional()
}).refine((value) => Object.keys(value).length > 0, 'At least one preference is required');

export const targetRolesSchema = z.object({ targetRoleSlugs: z.array(z.string().trim().toLowerCase().regex(/^[a-z0-9-]+$/)).max(20) });
export const subResourceIdSchema = z.object({ id: objectIdSchema });

export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['created', 'in_progress', 'paused', 'completed', 'cancelled', 'expired']).optional(),
  mode: z.enum(['text', 'voice']).optional(),
  sort: z.enum(['createdAt', '-createdAt', 'updatedAt', '-updatedAt']).default('-createdAt')
});

export const adminListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'suspended', 'deleted']).optional(),
  role: z.enum(['user', 'admin']).optional(),
  sort: z.enum(['createdAt', '-createdAt', 'name', '-name']).default('-createdAt')
});

export const adminRoleSchema = z.object({ role: z.enum(['user', 'admin']) });
