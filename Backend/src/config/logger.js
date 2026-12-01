import pino from 'pino';

export function createLogger(env) {
  return pino({
    level: env.LOG_LEVEL,
    redact: {
      paths: [
        'password', 'passwordHash', 'token', 'refreshToken', 'accessToken',
        'authorization', 'req.headers.authorization', 'headers.authorization',
        'apiKey', 'CLOUD_AI_API_KEY', 'CLOUD_STT_API_KEY', 'CLOUD_TTS_API_KEY',
        'SMTP_PASSWORD', 'JWT_SECRET', 'JWT_REFRESH_SECRET', 'LOCAL_JWT_SECRET', 'LOCAL_JWT_REFRESH_SECRET'
      ],
      censor: '[REDACTED]'
    },
    serializers: {
      err: pino.stdSerializers.err,
      req: pino.stdSerializers.req,
      res: pino.stdSerializers.res
    }
  });
}
