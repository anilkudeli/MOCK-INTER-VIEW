import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import pino from 'pino';
import crypto from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createOfflineSyncOperationModel, createSyncConflictModel, createSyncDeviceModel, createSyncDocumentModel } from '../../src/models/OfflineSyncOperation.js';
import { createInterviewSessionModel } from '../../src/models/InterviewSession.js';
import { SyncService } from '../../src/services/sync.service.js';
import { DatabaseManager } from '../../src/config/database.js';
import { TokenService } from '../../src/integrations/auth/tokenService.js';
import { createAuthenticate } from '../../src/middleware/authenticate.js';
import { createUserModel } from '../../src/models/User.js';
import { createRefreshTokenModel } from '../../src/models/RefreshToken.js';
import { createNotificationModel } from '../../src/models/Notification.js';
import { createAuditLogModel } from '../../src/models/AuditLog.js';
import { AuthRepository } from '../../src/repositories/auth.repository.js';
import { AuthService } from '../../src/services/auth.service.js';

let localMongo;
let cloudMongo;
let localConnection;
let cloudConnection;
let localOperation;
let localDocument;
let localConflict;
let localDevice;
let cloudOperation;
let cloudDocument;
let sessionModel;
let service;
let mode;

const userId = 'local-user-1';
const deviceId = 'device-primary';
const env = {
  APP_MODE: 'auto',
  SYNC_PUSH_BATCH_SIZE: 100,
  SYNC_PULL_BATCH_SIZE: 100,
  SYNC_MAX_ATTEMPTS: 2,
  SYNC_RETRY_BASE_MS: 1,
  SYNC_RETRY_MAX_MS: 2,
  SYNC_CONNECTIVITY_TIMEOUT_MS: 20,
  BCRYPT_COST: 4,
  AUTH_MAX_FAILED_ATTEMPTS: 5,
  AUTH_LOCKOUT_MINUTES: 15,
  EMAIL_VERIFICATION_TTL_MINUTES: 1440,
  LOCAL_JWT_SECRET: 'test-local-secret-at-least-32-characters-long',
  LOCAL_JWT_REFRESH_SECRET: 'test-local-refresh-secret-at-least-32-characters-long',
  LOCAL_JWT_ISSUER: 'mockmate-local',
  LOCAL_JWT_AUDIENCE: 'mockmate-local-api',
  LOCAL_ACCESS_TTL_SECONDS: 1800,
  OFFLINE_REFRESH_TTL_SECONDS: 3600,
  JWT_SECRET: 'test-access-secret-at-least-32-characters-long',
  JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-characters-long',
  JWT_ISSUER: 'mockmate-cloud',
  JWT_AUDIENCE: 'mockmate-api',
  JWT_ACCESS_TTL_SECONDS: 900,
  JWT_REFRESH_TTL_SECONDS: 3600
};

function operation({ entityType, entityId, operationType = 'create', baseVersion = 0, payload }) {
  return {
    operationId: crypto.randomUUID(),
    deviceId,
    entityType,
    entityId,
    operationType,
    baseVersion,
    payload
  };
}

async function clearModels() {
  await Promise.all([
    localOperation.deleteMany({}),
    localDocument.deleteMany({}),
    localConflict.deleteMany({}),
    localDevice.deleteMany({}),
    sessionModel.deleteMany({}),
    cloudOperation.deleteMany({}),
    cloudDocument.deleteMany({})
  ]);
}

beforeAll(async () => {
  localMongo = await MongoMemoryServer.create();
  cloudMongo = await MongoMemoryServer.create();
  localConnection = await mongoose.createConnection(localMongo.getUri()).asPromise();
  cloudConnection = await mongoose.createConnection(cloudMongo.getUri()).asPromise();
  localOperation = createOfflineSyncOperationModel(localConnection);
  localDocument = createSyncDocumentModel(localConnection);
  localConflict = createSyncConflictModel(localConnection);
  localDevice = createSyncDeviceModel(localConnection);
  cloudOperation = createOfflineSyncOperationModel(cloudConnection);
  cloudDocument = createSyncDocumentModel(cloudConnection);
  sessionModel = createInterviewSessionModel(localConnection);
  await Promise.all([
    localOperation.init(), localDocument.init(), localConflict.init(), localDevice.init(), sessionModel.init(),
    cloudOperation.init(), cloudDocument.init()
  ]);
});

beforeEach(async () => {
  mode = 'offline';
  const logger = pino({ level: 'silent' });
  service = new SyncService({
    Operation: localOperation,
    Document: localDocument,
    Conflict: localConflict,
    Device: localDevice,
    RemoteOperation: cloudOperation,
    RemoteDocument: cloudDocument,
    logger,
    env,
    modeManager: { mode: () => mode }
  });
  await clearModels();
});

afterAll(async () => {
  await localConnection?.close();
  await cloudConnection?.close();
  await localMongo?.stop();
  await cloudMongo?.stop();
});

describe('offline/online sync integration', () => {
  it('queues locally while offline, pushes ordered batches after reconnect, and replays idempotently', async () => {
    await service.registerDevice(userId, { deviceId, name: 'Test device' });
    const batch = [
      operation({ entityType: 'answer', entityId: 'answer-1', payload: { answerText: 'A' } }),
      operation({ entityType: 'question', entityId: 'question-1', payload: { order: 0, text: 'Q' } }),
      operation({ entityType: 'session', entityId: 'session-1', payload: { status: 'created' } })
    ];

    const queued = await service.push(userId, batch);
    expect(queued.results.map(({ status }) => status)).toEqual(['pending', 'pending', 'pending']);
    expect(await localOperation.countDocuments({ userId, status: 'pending' })).toBe(3);
    expect(await cloudDocument.countDocuments({ userId })).toBe(0);

    mode = 'online';
    const synced = await service.runPending(userId);
    expect(synced.processed).toBe(3);
    const orderedTypes = synced.results.map((result) => batch.find((item) => item.operationId === result.operationId).entityType);
    expect(orderedTypes).toEqual(['session', 'question', 'answer']);
    expect((await cloudDocument.find({ userId }).sort({ entityType: 1 }).lean()).map(({ entityType }) => entityType))
      .toEqual(['answer', 'question', 'session']);
    expect(await localOperation.countDocuments({ userId, status: 'synced' })).toBe(3);

    const replay = await service.push(userId, batch);
    expect(replay.results.every(({ replayed }) => replayed)).toBe(true);
    expect(await cloudDocument.countDocuments({ userId })).toBe(3);
    expect(await cloudOperation.countDocuments({ userId })).toBe(3);
  });

  it('records a domain write and query update in an embedded standalone-safe outbox', async () => {
    const userObjectId = new mongoose.Types.ObjectId();
    const session = await sessionModel.create({ userId: userObjectId });
    await sessionModel.findOneAndUpdate(
      { _id: session._id },
      { $set: { status: 'completed' } },
      { returnDocument: 'after', runValidators: true }
    );
    const saved = await sessionModel.findById(session._id).select('+syncOutbox').lean();
    expect(saved.syncOutbox).toHaveLength(2);
    expect(saved.syncOutbox.map(({ operationType }) => operationType)).toEqual(['create', 'update']);
    expect(saved.syncOutbox[0].entityId).toBe(saved.clientId);

    service.syncModels = [{ model: sessionModel }];
    expect(await service.materializeOutbox()).toBe(2);
    expect(await localOperation.countDocuments({ userId: String(userObjectId), status: 'pending' })).toBe(2);
    expect((await sessionModel.findById(session._id).select('+syncOutbox').lean()).syncOutbox).toHaveLength(0);
  });

  it('isolates users, detects version conflicts, resolves them, and returns tombstones with server timestamps', async () => {
    mode = 'online';
    await service.registerDevice(userId, { deviceId });
    await service.registerDevice('user-2', { deviceId: 'device-2' });
    await service.push(userId, [operation({ entityType: 'report', entityId: 'report-1', payload: { attemptNumber: 1 } })]);
    const first = await cloudDocument.findOne({ userId, entityId: 'report-1' }).lean();
    const firstEdit = operation({
      entityType: 'report',
      entityId: 'report-1',
      operationType: 'update',
      baseVersion: 1,
      payload: { attemptNumber: 2, generatedAt: '2000-01-01T00:00:00.000Z' }
    });
    await service.push(userId, [firstEdit]);
    const skewed = operation({
      entityType: 'report',
      entityId: 'report-1',
      operationType: 'update',
      baseVersion: 1,
      payload: { attemptNumber: 3, generatedAt: '1999-01-01T00:00:00.000Z' }
    });
    const conflictResult = await service.push(userId, [skewed]);
    expect(conflictResult.results[0].status).toBe('conflict');
    expect((await cloudDocument.findOne({ userId, entityId: 'report-1' })).payload.attemptNumber).toBe(2);
    expect((await service.conflicts(userId)).length).toBe(1);
    expect((await service.conflicts('user-2')).length).toBe(0);

    const conflict = (await service.conflicts(userId))[0];
    await service.resolveConflict(userId, conflict.conflictId, 'keep_local');
    const updated = await cloudDocument.findOne({ userId, entityId: 'report-1' }).lean();
    expect(updated.version).toBe(3);
    expect(updated.payload.attemptNumber).toBe(3);
    expect(updated.updatedAt.getTime()).toBeGreaterThan(new Date('1999-01-01').getTime());

    const deleteOperation = operation({ entityType: 'report', entityId: 'report-1', operationType: 'delete', baseVersion: 3, payload: {} });
    await service.push(userId, [deleteOperation]);
    const deleted = await cloudDocument.findOne({ userId, entityId: 'report-1' }).lean();
    expect(deleted.deletedAt).toBeInstanceOf(Date);
    const pull = await service.pull(userId, first.updatedAt);
    expect(pull.records.some(({ deletedAt }) => deletedAt)).toBe(true);
    expect((await service.pull('user-2')).records).toHaveLength(0);
  });

  it('recovers in-progress operations after restart and moves repeated failures to the dead-letter state', async () => {
    mode = 'online';
    await service.registerDevice(userId, { deviceId });
    const item = operation({ entityType: 'session', entityId: 'resume-after-crash', payload: { status: 'created' } });
    const queued = await service.queue(userId, item);
    await localOperation.updateOne({ operationId: queued.operationId }, { $set: { status: 'in_progress' } });
    expect(await service.recover()).toBe(1);
    expect((await service.runPending(userId)).processed).toBe(1);
    expect((await localOperation.findOne({ operationId: item.operationId })).status).toBe('synced');

    const broken = new SyncService({
      Operation: localOperation,
      Document: localDocument,
      Conflict: localConflict,
      Device: localDevice,
      RemoteOperation: cloudOperation,
      RemoteDocument: { findOne: () => ({ lean: () => Promise.reject(new Error('simulated outage')) }) },
      logger: pino({ level: 'silent' }),
      env,
      modeManager: { mode: () => 'online' }
    });
    const failed = await broken.queue(userId, operation({ entityType: 'session', entityId: 'will-fail', payload: { status: 'created' } }));
    await broken.runPending(userId);
    await localOperation.updateOne({ operationId: failed.operationId }, { $set: { nextRetryAt: new Date(0) } });
    await broken.runPending(userId);
    expect((await localOperation.findOne({ operationId: failed.operationId })).status).toBe('dead_letter');
  });

  it('uses separate offline and cloud token issuers and rejects a cloud token in offline mode', async () => {
    const tokens = new TokenService(env, { mode: () => 'offline' });
    const localToken = tokens.signAccess({ _id: userId, role: 'user' });
    expect(tokens.verifyAccess(localToken).store).toBe('local');
    const cloudTokens = new TokenService(env, { mode: () => 'online' });
    const cloudToken = cloudTokens.signAccess({ _id: userId, role: 'user' });
    expect(cloudTokens.verifyAccess(cloudToken).store).toBe('cloud');

    const authenticate = createAuthenticate(tokens, { findUserById: async () => ({ _id: userId, role: 'user', email: 'u@example.com', name: 'User', status: 'active' }) }, { mode: () => 'offline' });
    let authError;
    await authenticate({ get: () => `Bearer ${cloudToken}` }, {}, (error) => { authError = error; });
    expect(authError.statusCode).toBe(401);
  });

  it('authenticates locally without invoking cloud email or cloud storage', async () => {
    const LocalUser = createUserModel(localConnection);
    const CloudUser = createUserModel(cloudConnection);
    await LocalUser.deleteMany({});
    await CloudUser.deleteMany({});
    const tokens = new TokenService(env, { mode: () => 'offline' });
    const repository = new AuthRepository({
      User: LocalUser,
      RefreshToken: createRefreshTokenModel(localConnection),
      Notification: createNotificationModel(localConnection),
      AuditLog: createAuditLogModel(localConnection)
    });
    const auth = new AuthService({
      env,
      repository,
      tokens,
      emailService: { send: async () => { throw new Error('email must not be called offline'); } },
      logger: pino({ level: 'silent' })
    });
    const req = { ip: '127.0.0.1', get: () => 'offline-test' };
    const registration = await auth.register({ name: 'Offline User', email: 'offline@example.com', password: 'Valid!Password1' }, req);
    expect(registration.verificationRequired).toBe(false);
    const session = await auth.login({ email: 'offline@example.com', password: 'Valid!Password1' }, req);
    expect(tokens.verifyAccess(session.accessToken).store).toBe('local');
    expect(await CloudUser.countDocuments({})).toBe(0);
  });

  it('routes unchanged model contracts to separate databases when runtime mode changes', async () => {
    let activeMode = 'offline';
    const manager = new DatabaseManager({ APP_MODE: 'auto' }, pino({ level: 'silent' }));
    manager.connections.set('local', localConnection);
    manager.connections.set('cloud', cloudConnection);
    manager.setOperatingMode({ mode: () => activeMode });
    const routed = manager.modelConnection().model('ModeRoutedSample', new mongoose.Schema({ value: String }));
    await routed.create({ value: 'local-only' });
    activeMode = 'online';
    await routed.create({ value: 'cloud-only' });
    expect(await localConnection.models.ModeRoutedSample.countDocuments({})).toBe(1);
    expect(await cloudConnection.models.ModeRoutedSample.countDocuments({})).toBe(1);
  });
});
