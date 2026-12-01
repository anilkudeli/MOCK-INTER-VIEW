import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import pino from 'pino';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { loadEnv } from '../../src/config/env.js';
import { DatabaseManager } from '../../src/config/database.js';
import { createTestApp } from '../setup/testApp.js';
import { createUserModel } from '../../src/models/User.js';
import { TokenService } from '../../src/integrations/auth/tokenService.js';

let mongo;
let database;
let app;
let env;
let logger;
let adminToken;
let userToken;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  env = loadEnv({
    NODE_ENV: 'test', APP_MODE: 'offline', LOCAL_MONGODB_URI: mongo.getUri(),
    CORS_ORIGINS: 'http://localhost:3000', TRUST_PROXY: 'false', LOG_LEVEL: 'info',
    SWAGGER_ENABLED: 'false', RATE_LIMIT_WINDOW_MS: '1000', RATE_LIMIT_MAX_REQUESTS: '100',
    MAX_UPLOAD_SIZE_BYTES: '1000000', MONGODB_CONNECT_TIMEOUT_MS: '10000', PORT: '5000',
    JWT_SECRET: 'test-access-secret-at-least-32-characters-long',
    JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-characters-long',
    LOCAL_JWT_SECRET: 'test-local-secret-at-least-32-characters-long',
    LOCAL_JWT_REFRESH_SECRET: 'test-local-refresh-secret-at-least-32-characters-long'
  }).data;
  logger = pino({ level: 'silent' });
  database = new DatabaseManager(env, logger);
  await database.connect('local', mongo.getUri(), { maxAttempts: 2, baseDelayMs: 10 });
  app = createTestApp({ env, logger, database });
  const User = createUserModel(database.get('local'));
  const [admin, user] = await User.create([
    { name: 'Admin User', email: 'admin@example.com', passwordHash: 'not-used', role: 'admin', isEmailVerified: true },
    { name: 'Regular User', email: 'user@example.com', passwordHash: 'not-used', isEmailVerified: true }
  ]);
  const tokens = new TokenService(env);
  adminToken = tokens.signAccess(admin);
  userToken = tokens.signAccess(user);
});

afterAll(async () => { await database?.disconnect(); await mongo?.stop(); });

describe('foundation HTTP behavior', () => {
  it('boots and returns liveness in the standard response format', async () => {
    const response = await request(app).get('/api/v1/health').expect(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('alive');
  });

  it('returns readiness with database and AI status', async () => {
    const response = await request(app).get('/api/v1/health/ready').expect(200);
    expect(response.body.data.mode).toBe('offline');
    expect(response.body.data.databases.local.status).toBe('connected');
    expect(response.body.data.ai.status).toBe('not_configured');
  });

  it('returns standardized 404 responses', async () => {
    const response = await request(app).get('/api/v1/missing').expect(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('returns standardized malformed JSON errors', async () => {
    const response = await request(app).post('/api/v1/system/settings/test').set('Content-Type', 'application/json').send('{bad').expect(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('MALFORMED_JSON');
  });

  it('returns validation errors from Zod', async () => {
    const response = await request(app).put('/api/v1/system/settings/bad key').set('Authorization', `Bearer ${adminToken}`).send({ value: 1 }).expect(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('BAD_REQUEST');
  });

  it('neutralizes MongoDB operator keys and dot keys', async () => {
    await request(app).put('/api/v1/system/settings/sanitized').set('Authorization', `Bearer ${adminToken}`).send({ value: { '$ne': 'x', 'profile.admin': true, safe: 'ok' } }).expect(200);
    const response = await request(app).get('/api/v1/system/settings/sanitized').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(response.body.data.value).toEqual({ safe: 'ok' });
  });

  it('rate limit triggers 429', async () => {
    const limitedEnv = { ...env, RATE_LIMIT_MAX_REQUESTS: 2, RATE_LIMIT_WINDOW_MS: 60000 };
    const limited = createTestApp({ env: limitedEnv, logger, database });
    await request(limited).get('/api/v1/health').expect(200);
    await request(limited).get('/api/v1/health').expect(200);
    const response = await request(limited).get('/api/v1/health').expect(429);
    expect(response.body.error.code).toBe('TOO_MANY_REQUESTS');
  });

  it('protects system settings reads and mutations with admin authorization', async () => {
    await request(app).get('/api/v1/system/settings').expect(401);
    await request(app).put('/api/v1/system/settings/phase12').set('Authorization', `Bearer ${userToken}`).send({ value: 'blocked' }).expect(403);
    await request(app).get('/api/v1/system/settings').set('Authorization', `Bearer ${adminToken}`).expect(200);
    await request(app).put('/api/v1/system/settings/phase12').set('Authorization', `Bearer ${adminToken}`).send({ value: 'allowed' }).expect(200);
  });
});
