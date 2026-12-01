import { z } from 'zod';

export const resumeIdSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid resume id') });
export const resumeEditSchema = z.object({
  isPrimary: z.boolean().optional(),
  parsed: z.object({
    skills: z.array(z.string().trim().max(100)).max(200).optional(),
    education: z.array(z.unknown()).max(100).optional(),
    experience: z.array(z.unknown()).max(100).optional(),
    projects: z.array(z.unknown()).max(100).optional(),
    contactInfo: z.record(z.string(), z.unknown()).optional()
  }).optional(),
  originalFileName: z.string().trim().min(1).max(255).optional()
});
