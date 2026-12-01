import { z } from 'zod';

const nameSchema = z.string().trim().min(2).max(100);
const emailSchema = z.string().trim().toLowerCase().email().max(254);
const passwordSchema = z.string().min(10).max(128)
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[0-9]/, 'Password must contain a number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain a special character');

export const registerSchema = z.object({ name: nameSchema, email: emailSchema, password: passwordSchema });
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });
export const refreshSchema = z.object({ refreshToken: z.string().min(20).max(4096) });
export const logoutSchema = z.object({ refreshToken: z.string().min(20).max(4096).optional(), all: z.boolean().optional() });
export const forgotPasswordSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z.object({ token: z.string().min(20).max(4096), password: passwordSchema });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema });
export const resendVerificationSchema = z.object({ email: emailSchema });
export const updateMeSchema = z.object({ name: nameSchema.optional() }).refine((value) => Object.keys(value).length > 0, 'At least one field is required');
export const sessionIdSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid session id') });
