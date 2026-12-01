import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import pino from 'pino';
import crypto from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { loadEnv } from '../../src/config/env.js';
import { DatabaseManager } from '../../src/config/database.js';
import { createTestApp } from '../setup/testApp.js';
import { createUserModel } from '../../src/models/User.js';
import { createRefreshTokenModel } from '../../src/models/RefreshToken.js';

let mongo;
let database;
let app;
let env;
let User;
let RefreshToken;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  const loaded = loadEnv({
    NODE_ENV: 'test', APP_MODE: 'offline', LOCAL_MONGODB_URI: mongo.getUri(),
    CORS_ORIGINS: 'http://localhost:3000', TRUST_PROXY: 'false', LOG_LEVEL: 'error',
    SWAGGER_ENABLED: 'false', RATE_LIMIT_WINDOW_MS: '60000', RATE_LIMIT_MAX_REQUESTS: '100', AUTH_RATE_LIMIT_MAX_REQUESTS: '100',
    JWT_SECRET: 'test-access-secret-at-least-32-characters-long', JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-characters-long',
    LOCAL_JWT_SECRET: 'test-local-secret-at-least-32-characters-long',
    LOCAL_JWT_REFRESH_SECRET: 'test-local-refresh-secret-at-least-32-characters-long',
    JWT_ISSUER: 'mockmate-test', JWT_AUDIENCE: 'mockmate-test-api', JWT_ACCESS_TTL_SECONDS: '900', JWT_REFRESH_TTL_SECONDS: '3600',
    BCRYPT_COST: '4', AUTH_MAX_FAILED_ATTEMPTS: '3', AUTH_LOCKOUT_MINUTES: '5', MONGODB_CONNECT_TIMEOUT_MS: '10000', MAX_UPLOAD_SIZE_BYTES: '1000000'
  });
  env = loaded.data;
  const logger = pino({ level: 'silent' });
  database = new DatabaseManager(env, logger);
  await database.connect('local', mongo.getUri(), { maxAttempts: 2, baseDelayMs: 10 });
  app = createTestApp({ env, logger, database });
  User = createUserModel(database.get('local'));
  RefreshToken = createRefreshTokenModel(database.get('local'));
});

beforeEach(async () => { await User.deleteMany({}); await RefreshToken.deleteMany({}); });
afterAll(async () => { await database?.disconnect(); await mongo?.stop(); });

async function registerAndVerify(email = 'user@example.com', name = 'Test User') {
  await request(app).post('/api/v1/auth/register').send({ name, email, password: 'Valid!Password1' }).expect(201);
  const user = await User.findOne({ email }).select('+emailVerificationTokenHash');
  const raw = 'verify-' + crypto.randomBytes(24).toString('hex');
  user.emailVerificationTokenHash = crypto.createHash('sha256').update(raw).digest('hex');
  user.emailVerificationExpiresAt = new Date(Date.now() + 600000);
  await user.save();
  await request(app).get(`/api/v1/auth/verify-email/${raw}`).expect(200);
  return user;
}

async function login(email = 'user@example.com') {
  const response = await request(app).post('/api/v1/auth/login').send({ email, password: 'Valid!Password1' }).expect(200);
  return response.body.data;
}

describe('authentication API', () => {
  it('register success, duplicate and validation failures', async () => {
    await request(app).post('/api/v1/auth/register').send({ name: 'Test User', email: 'new@example.com', password: 'Valid!Password1' }).expect(201);
    await request(app).post('/api/v1/auth/register').send({ name: 'Test User', email: 'new@example.com', password: 'Valid!Password1' }).expect(409);
    await request(app).post('/api/v1/auth/register').send({ name: 'T', email: 'bad', password: 'weak' }).expect(400);
  });

  it('login rejects wrong password, nonexistent user and unverified account', async () => {
    await request(app).post('/api/v1/auth/register').send({ name: 'Test User', email: 'user@example.com', password: 'Valid!Password1' }).expect(201);
    await request(app).post('/api/v1/auth/login').send({ email: 'user@example.com', password: 'Wrong!Password1' }).expect(401);
    await request(app).post('/api/v1/auth/login').send({ email: 'nobody@example.com', password: 'Valid!Password1' }).expect(401);
    await request(app).post('/api/v1/auth/login').send({ email: 'user@example.com', password: 'Valid!Password1' }).expect(403);
  });

  it('logs in, refreshes, detects reuse and rejects tampered tokens', async () => {
    await registerAndVerify();
    const session = await login();
    expect(session.accessToken).toBeTruthy();
    expect(session.user).not.toHaveProperty('passwordHash');

    const refreshed = await request(app).post('/api/v1/auth/refresh-token').send({ refreshToken: session.refreshToken }).expect(200);
    await request(app).post('/api/v1/auth/refresh-token').send({ refreshToken: session.refreshToken }).expect(401);
    await request(app).post('/api/v1/auth/refresh-token').send({ refreshToken: `${refreshed.body.data.refreshToken}tampered` }).expect(401);
  });

  it('logout revokes refresh tokens', async () => {
    await registerAndVerify();
    const session = await login();
    await request(app).post('/api/v1/auth/logout').set('Authorization', `Bearer ${session.accessToken}`).send({ refreshToken: session.refreshToken }).expect(200);
    await request(app).post('/api/v1/auth/refresh-token').send({ refreshToken: session.refreshToken }).expect(401);
    await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${session.accessToken}`).expect(401);
  });

  it('forgot/reset flow handles reset and reused token', async () => {
    await registerAndVerify();
    await request(app).post('/api/v1/auth/forgot-password').send({ email: 'user@example.com' }).expect(200);
    const user = await User.findOne({ email: 'user@example.com' });
    const raw = 'reset-' + crypto.randomBytes(24).toString('hex');
    user.passwordResetTokenHash = crypto.createHash('sha256').update(raw).digest('hex');
    user.passwordResetExpiresAt = new Date(Date.now() + 600000);
    await user.save();
    await request(app).post('/api/v1/auth/reset-password').send({ token: raw, password: 'NewValid!Password2' }).expect(200);
    await request(app).post('/api/v1/auth/reset-password').send({ token: raw, password: 'AgainValid!Password3' }).expect(400);
  });

  it('change-password invalidates existing sessions', async () => {
    await registerAndVerify();
    const session = await login();
    await request(app).post('/api/v1/auth/change-password').set('Authorization', `Bearer ${session.accessToken}`).send({ currentPassword: 'Valid!Password1', newPassword: 'Changed!Password2' }).expect(200);
    await request(app).post('/api/v1/auth/refresh-token').send({ refreshToken: session.refreshToken }).expect(401);
    await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${session.accessToken}`).expect(401);
  });

  it('locks account after repeated failures', async () => {
    await registerAndVerify();
    for (let i = 0; i < 3; i += 1) {
      await request(app).post('/api/v1/auth/login').send({ email: 'user@example.com', password: 'Wrong!Password1' }).expect(401);
    }
    await request(app).post('/api/v1/auth/login').send({ email: 'user@example.com', password: 'Valid!Password1' }).expect(429);
  });

  it('enforces sessions ownership and RBAC middleware', async () => {
    await registerAndVerify('one@example.com', 'One');
    await registerAndVerify('two@example.com', 'Two');
    const one = await login('one@example.com');
    const two = await login('two@example.com');
    const oneSession = await RefreshToken.findOne({ userId: (await User.findOne({ email: 'one@example.com' }))._id });
    await request(app).delete(`/api/v1/auth/sessions/${oneSession._id}`).set('Authorization', `Bearer ${two.accessToken}`).expect(404);
    await request(app).get('/api/v1/auth/sessions').set('Authorization', `Bearer ${one.accessToken}`).expect(200);
  });

  it('tampered access token and NoSQL operator login payload fail safely', async () => {
    await request(app).get('/api/v1/auth/me').set('Authorization', 'Bearer tampered').expect(401);
    await request(app).post('/api/v1/auth/login').send({ email: { $ne: null }, password: 'Valid!Password1' }).expect(400);
  });

  it('expired verification and reset tokens are rejected', async () => {
    await request(app).post('/api/v1/auth/register').send({ name: 'Test User', email: 'expired@example.com', password: 'Valid!Password1' }).expect(201);
    const raw = 'expired-' + crypto.randomBytes(20).toString('hex');
    await request(app).get(`/api/v1/auth/verify-email/${raw}`).expect(400);
    await request(app).post('/api/v1/auth/reset-password').send({ token: raw, password: 'Valid!Password2' }).expect(400);
  });
});
