import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createAuthRateLimit } from '../middleware/authRateLimit.js';
import { registerSchema, loginSchema, refreshSchema, logoutSchema, forgotPasswordSchema, resetPasswordSchema, changePasswordSchema, resendVerificationSchema, updateMeSchema, sessionIdSchema } from '../validators/auth.schema.js';

export function createAuthRoutes({ controller, authenticate, env }) {
  const router = Router();
  const authLimit = createAuthRateLimit(env);

  router.post('/register', authLimit, validate(registerSchema), asyncHandler(controller.register));
  router.post('/login', authLimit, validate(loginSchema), asyncHandler(controller.login));
  router.post('/logout', authenticate, validate(logoutSchema), asyncHandler(controller.logout));
  router.post('/logout-all', authenticate, asyncHandler(controller.logoutAll));
  router.post('/refresh-token', authLimit, validate(refreshSchema), asyncHandler(controller.refresh));
  router.post('/forgot-password', authLimit, validate(forgotPasswordSchema), asyncHandler(controller.forgotPassword));
  router.post('/reset-password', authLimit, validate(resetPasswordSchema), asyncHandler(controller.resetPassword));
  router.post('/change-password', authLimit, authenticate, validate(changePasswordSchema), asyncHandler(controller.changePassword));
  router.get('/verify-email/:token', authLimit, asyncHandler(controller.verifyEmail));
  router.post('/resend-verification', authLimit, validate(resendVerificationSchema), asyncHandler(controller.resendVerification));
  router.get('/me', authenticate, asyncHandler(controller.me));
  router.patch('/me', authenticate, validate(updateMeSchema), asyncHandler(controller.updateMe));
  router.delete('/me', authenticate, asyncHandler(controller.deactivateMe));
  router.get('/sessions', authenticate, asyncHandler(controller.sessions));
  router.delete('/sessions/:id', authenticate, validate(sessionIdSchema, 'params'), asyncHandler(controller.deleteSession));

  return router;
}
