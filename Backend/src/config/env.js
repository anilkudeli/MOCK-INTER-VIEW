import 'dotenv/config';
import { z } from 'zod';

const integerFromString = (fallback) => z.preprocess(
  (value) => value === undefined || value === '' ? fallback : Number(value),
  z.number().int().positive()
);

const booleanFromString = z.preprocess(
  (value) => value === undefined ? false : typeof value === 'boolean' ? value : ['true', '1', 'yes'].includes(String(value).toLowerCase()),
  z.boolean()
);

export function createEnvSchema() {
  return z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: integerFromString(5000),
    APP_MODE: z.enum(['online', 'offline', 'auto']).default('auto'),
    MONGODB_URI: z.string().min(1).optional(),
    LOCAL_MONGODB_URI: z.string().min(1).optional(),
    CLOUD_MONGODB_URI: z.string().min(1).optional(),
    MONGODB_CONNECT_TIMEOUT_MS: integerFromString(10000),
    JWT_SECRET: z.string().min(32).optional(),
    JWT_REFRESH_SECRET: z.string().min(32).optional(),
    JWT_ISSUER: z.string().default('mockmate-cloud'),
    JWT_AUDIENCE: z.string().default('mockmate-api'),
    JWT_ACCESS_TTL_SECONDS: integerFromString(900),
    JWT_REFRESH_TTL_SECONDS: integerFromString(604800),
    LOCAL_JWT_ISSUER: z.string().default('mockmate-local'),
    LOCAL_JWT_AUDIENCE: z.string().default('mockmate-local-api'),
    LOCAL_JWT_SECRET: z.string().min(32).optional(),
    LOCAL_JWT_REFRESH_SECRET: z.string().min(32).optional(),
    LOCAL_ACCESS_TTL_SECONDS: integerFromString(3600),
    OFFLINE_REFRESH_TTL_SECONDS: integerFromString(86400),
    BCRYPT_COST: z.preprocess((value) => value === undefined ? 12 : Number(value), z.number().int().min(4).max(15)),
    AUTH_MAX_FAILED_ATTEMPTS: integerFromString(5),
    AUTH_LOCKOUT_MINUTES: integerFromString(15),
    CORS_ORIGINS: z.string().default('http://localhost:3000'),
    TRUST_PROXY: booleanFromString,
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
    LOCAL_AI_BASE_URL: z.string().url().optional().or(z.literal('')),
    LOCAL_AI_MODEL: z.string().optional(),
    AI_REQUEST_TIMEOUT_MS: integerFromString(60000),
    AI_MAX_RETRIES: z.preprocess((value) => value === undefined ? 2 : Number(value), z.number().int().min(0).max(10)),
    CLOUD_AI_BASE_URL: z.string().url().optional().or(z.literal('')),
    CLOUD_AI_API_KEY: z.string().optional(),
    CLOUD_AI_MODEL: z.string().optional(),
    LOCAL_STT_BASE_URL: z.string().url().optional().or(z.literal('')),
    LOCAL_STT_MODEL: z.string().optional(),
    LOCAL_TTS_BASE_URL: z.string().url().optional().or(z.literal('')),
    LOCAL_TTS_MODEL: z.string().optional(),
    CLOUD_STT_BASE_URL: z.string().url().optional().or(z.literal('')),
    CLOUD_STT_API_KEY: z.string().optional(),
    CLOUD_STT_MODEL: z.string().optional(),
    CLOUD_TTS_BASE_URL: z.string().url().optional().or(z.literal('')),
    CLOUD_TTS_API_KEY: z.string().optional(),
    CLOUD_TTS_MODEL: z.string().optional(),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.preprocess((value) => value === undefined || value === '' ? 587 : Number(value), z.number().int().positive()),
    SMTP_SECURE: booleanFromString,
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    EMAIL_FROM: z.string().optional(),
    EMAIL_VERIFICATION_TTL_MINUTES: integerFromString(1440),
    PASSWORD_RESET_TTL_MINUTES: integerFromString(30),
    UPLOAD_DIRECTORY: z.string().default('./storage/uploads'),
    MAX_UPLOAD_SIZE_BYTES: integerFromString(10000000),
    MAX_AUDIO_DURATION_SECONDS: integerFromString(600),
    RESUME_MAX_SIZE_BYTES: integerFromString(10000000),
    VOICE_MAX_SIZE_BYTES: integerFromString(25000000),
    VOICE_USER_QUOTA_BYTES: integerFromString(250000000),
    ALLOWED_AUDIO_FORMATS: z.string().default('wav,mp3,webm,ogg,m4a'),
    ALLOWED_AUDIO_MIME_TYPES: z.string().default('audio/wav,audio/x-wav,audio/mpeg,audio/webm,audio/ogg,audio/mp4'),
    FFPROBE_PATH: z.string().optional(),
    VOICE_TRANSCRIPTION_TIMEOUT_MS: integerFromString(120000),
    VOICE_TTS_TIMEOUT_MS: integerFromString(120000),
    FILE_RETENTION_DAYS: integerFromString(30),
    SYNC_PUSH_BATCH_SIZE: integerFromString(100),
    SYNC_PULL_BATCH_SIZE: integerFromString(100),
    SYNC_MAX_ATTEMPTS: integerFromString(10),
    SYNC_RETRY_BASE_MS: integerFromString(1000),
    SYNC_RETRY_MAX_MS: integerFromString(3600000),
    SYNC_JOB_INTERVAL_MS: integerFromString(30000),
    SYNC_CONNECTIVITY_TIMEOUT_MS: integerFromString(5000),
    RATE_LIMIT_WINDOW_MS: integerFromString(900000),
    RATE_LIMIT_MAX_REQUESTS: integerFromString(100),
    AUTH_RATE_LIMIT_MAX_REQUESTS: integerFromString(10),
    AI_RATE_LIMIT_MAX_REQUESTS: integerFromString(20),
    AI_PER_USER_DAILY_LIMIT: integerFromString(100),
    MAX_CONCURRENT_INTERVIEW_SESSIONS: integerFromString(3),
    INTERVIEW_STALE_MINUTES: integerFromString(1440),
    SWAGGER_ENABLED: booleanFromString
  }).superRefine((value, ctx) => {
    if (value.APP_MODE !== 'offline' && !value.MONGODB_URI && !value.CLOUD_MONGODB_URI) {
      ctx.addIssue({ code: 'custom', path: ['MONGODB_URI'], message: 'MONGODB_URI or CLOUD_MONGODB_URI is required for online/auto mode' });
    }
    if (value.APP_MODE !== 'online' && !value.LOCAL_JWT_SECRET) {
      ctx.addIssue({ code: 'custom', path: ['LOCAL_JWT_SECRET'], message: 'LOCAL_JWT_SECRET is required when local authentication may be used' });
    }
    if (value.APP_MODE !== 'online' && !value.LOCAL_JWT_REFRESH_SECRET) {
      ctx.addIssue({ code: 'custom', path: ['LOCAL_JWT_REFRESH_SECRET'], message: 'LOCAL_JWT_REFRESH_SECRET is required when local authentication may be used' });
    }
    if (value.APP_MODE !== 'offline' && (!value.JWT_SECRET || !value.JWT_REFRESH_SECRET)) {
      ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'JWT_SECRET and JWT_REFRESH_SECRET are required when cloud authentication may be used' });
    }
  });
}

export function loadEnv(source = process.env, options = {}) {
  const schema = createEnvSchema();
  const normalizedSource = Object.fromEntries(
    Object.entries(source).map(([key, value]) => [key, value === '' ? undefined : value])
  );
  const parsed = schema.safeParse(normalizedSource);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
    if (options.throw !== false) {
      const error = new Error(`Environment validation failed: ${JSON.stringify(details)}`);
      error.details = details;
      throw error;
    }
    return { success: false, details, data: null };
  }
  return { success: true, details: [], data: parsed.data };
}

export const env = loadEnv(process.env).data;
