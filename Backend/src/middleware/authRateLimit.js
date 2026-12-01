import rateLimit from 'express-rate-limit';

export function createAuthRateLimit(env) {
  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit: env.AUTH_RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Too many authentication attempts', data: null, error: { code: 'TOO_MANY_REQUESTS', details: [] } }
  });
}
