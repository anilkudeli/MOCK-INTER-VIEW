import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import pinoHttp from 'pino-http';
import { requestId } from './middleware/requestId.js';
import { sanitizeMongoPayload } from './middleware/sanitize.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { openApiDocument } from './docs/swagger.js';

export function createApp({ env, logger, apiRoutes }) {
  const app = express();
  app.disable('x-powered-by');
  if (env.TRUST_PROXY) app.set('trust proxy', 1);

  app.use(requestId);
  app.use(pinoHttp({ logger, genReqId: (req) => req.id }));
  app.use(helmet());

  const origins = env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean);
  app.use(cors({ origin(origin, callback) { if (!origin || origins.includes(origin)) callback(null, true); else callback(new Error('CORS origin is not allowed')); }, credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: `${env.MAX_UPLOAD_SIZE_BYTES}b` }));
  app.use(express.urlencoded({ extended: true, limit: `${env.MAX_UPLOAD_SIZE_BYTES}b` }));
  app.use(sanitizeMongoPayload);

  app.use(rateLimit({ windowMs: env.RATE_LIMIT_WINDOW_MS, limit: env.RATE_LIMIT_MAX_REQUESTS, standardHeaders: 'draft-8', legacyHeaders: false, message: { success: false, message: 'Too many requests', data: null, error: { code: 'TOO_MANY_REQUESTS', details: [] } } }));

  if (env.SWAGGER_ENABLED) app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));
  app.use('/api/v1', apiRoutes);

  app.use(notFound);
  app.use(errorHandler(logger));
  return app;
}
