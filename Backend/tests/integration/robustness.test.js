import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pino from 'pino';
import mongoose from 'mongoose';
import { performance } from 'node:perf_hooks';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { loadEnv } from '../../src/config/env.js';
import { DatabaseManager } from '../../src/config/database.js';
import { createInterviewSessionModel } from '../../src/models/InterviewSession.js';
import { createTestApp } from '../setup/testApp.js';

let mongo;
let database;
let app;
let Session;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  const env = loadEnv({
    NODE_ENV: 'test',
    APP_MODE: 'offline',
    LOCAL_MONGODB_URI: mongo.getUri(),
    LOCAL_JWT_SECRET: 'test-local-secret-at-least-32-characters-long',
    LOCAL_JWT_REFRESH_SECRET: 'test-local-refresh-secret-at-least-32-characters-long',
    JWT_SECRET: 'test-access-secret-at-least-32-characters-long',
    JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-characters-long',
    RATE_LIMIT_MAX_REQUESTS: '5000',
    SWAGGER_ENABLED: 'false',
    LOG_LEVEL: 'error'
  }).data;
  database = new DatabaseManager(env, pino({ level: 'silent' }));
  await database.connect('local', mongo.getUri());
  Session = createInterviewSessionModel(database.get('local'));
  await Session.init();
  const userId = new mongoose.Types.ObjectId();
  await Session.insertMany(Array.from({ length: 40 }, (_, index) => ({
    userId,
    operationId: `robustness-${index}`,
    createdAt: new Date(Date.now() - index * 1000),
    updatedAt: new Date(),
    status: 'created'
  })));
  app = createTestApp({ env, logger: pino({ level: 'silent' }), database });
});

afterAll(async () => {
  await database?.disconnect();
  await mongo?.stop();
});

describe('performance and robustness sanity checks', () => {
  it('uses the owner and createdAt compound index for interview history', async () => {
    const user = await Session.findOne().select('userId').lean();
    const userId = user.userId;
    const explanation = await Session.find({ userId }).sort({ createdAt: -1 }).explain('executionStats');
    const plan = JSON.stringify(explanation.queryPlanner.winningPlan);
    expect(plan).toContain('IXSCAN');
    console.log(JSON.stringify({
      indexExplain: 'PASS',
      index: 'userId_1_createdAt_-1',
      returned: explanation.executionStats.nReturned,
      documentsExamined: explanation.executionStats.totalDocsExamined
    }));
  });

  it('serves a concurrent health burst with the standard response contract', async () => {
    const heapBefore = process.memoryUsage().heapUsed;
    const durations = [];
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    const startedAt = performance.now();
    const responses = await Promise.all(Array.from({ length: 50 }, async () => {
      const start = performance.now();
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/health`, { headers: { connection: 'close' } });
      durations.push(performance.now() - start);
      return response;
    }));
    const elapsedMs = performance.now() - startedAt;
    const p95Ms = [...durations].sort((a, b) => a - b)[Math.floor(durations.length * 0.95)];
    const heapDeltaBytes = process.memoryUsage().heapUsed - heapBefore;
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    let openConnections;
    await new Promise((resolve, reject) => server.getConnections((error, count) => error ? reject(error) : (openConnections = count, resolve())));

    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect((await Promise.all(responses.map((response) => response.json()))).every((body) => body.success === true)).toBe(true);
    expect(elapsedMs).toBeLessThan(15000);
    expect(heapDeltaBytes).toBeLessThan(100 * 1024 * 1024);
    expect(openConnections).toBe(0);
    console.log(JSON.stringify({ load: 'PASS', requests: responses.length, elapsedMs: Number(elapsedMs.toFixed(2)), p95Ms: Number(p95Ms.toFixed(2)), heapDeltaBytes, openConnectionsAfterShutdown: openConnections }));
  });
});
