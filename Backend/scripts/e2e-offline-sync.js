import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import pino from 'pino';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createOfflineSyncOperationModel, createSyncConflictModel, createSyncDeviceModel, createSyncDocumentModel } from '../src/models/OfflineSyncOperation.js';
import { SyncService } from '../src/services/sync.service.js';

const env = {
  SYNC_PUSH_BATCH_SIZE: 100,
  SYNC_PULL_BATCH_SIZE: 100,
  SYNC_MAX_ATTEMPTS: 5,
  SYNC_RETRY_BASE_MS: 100,
  SYNC_RETRY_MAX_MS: 5000
};
const localMongo = await MongoMemoryServer.create();
const cloudMongo = await MongoMemoryServer.create();
let local;
let cloud;

try {
  local = await mongoose.createConnection(localMongo.getUri()).asPromise();
  cloud = await mongoose.createConnection(cloudMongo.getUri()).asPromise();
  const Operation = createOfflineSyncOperationModel(local);
  const Device = createSyncDeviceModel(local);
  const Conflict = createSyncConflictModel(local);
  const Document = createSyncDocumentModel(local);
  const RemoteOperation = createOfflineSyncOperationModel(cloud);
  const RemoteDocument = createSyncDocumentModel(cloud);
  await Promise.all([Operation.init(), Device.init(), Conflict.init(), Document.init(), RemoteOperation.init(), RemoteDocument.init()]);

  let mode = 'offline';
  const service = new SyncService({
    Operation, Device, Conflict, Document, RemoteOperation, RemoteDocument,
    env, logger: pino({ level: 'silent' }), modeManager: { mode: () => mode }
  });
  const userId = 'e2e-user';
  const deviceId = 'e2e-device';
  await service.registerDevice(userId, { deviceId, name: 'E2E device' });
  const makeOperation = (entityType, entityId, payload) => ({
    operationId: crypto.randomUUID(), deviceId, entityType, entityId,
    operationType: 'create', payload, baseVersion: 0
  });
  const batch = [
    makeOperation('answer', 'answer-e2e', { answerText: 'A complete offline answer' }),
    makeOperation('question', 'question-e2e', { order: 0, text: 'An offline question' }),
    makeOperation('session', 'session-e2e', { status: 'completed' })
  ];

  const queued = await service.push(userId, batch);
  assert.equal(queued.results.filter((item) => item.status === 'pending').length, 3);
  assert.equal(await RemoteDocument.countDocuments({ userId }), 0, 'offline mode must not write cloud data');

  mode = 'online';
  const resumed = await service.runPending(userId);
  assert.equal(resumed.processed, 3);
  assert.equal(await RemoteDocument.countDocuments({ userId }), 3);
  const replay = await service.push(userId, batch);
  assert.ok(replay.results.every((item) => item.replayed));
  assert.equal(await RemoteDocument.countDocuments({ userId }), 3, 'replay must be idempotent');

  console.log(JSON.stringify({
    result: 'PASS',
    localOperations: await Operation.countDocuments({ userId }),
    cloudDocuments: await RemoteDocument.countDocuments({ userId }),
    replayDuplicates: await RemoteDocument.countDocuments({ userId }) - 3,
    syncState: await service.status(userId)
  }, null, 2));
} finally {
  await local?.close();
  await cloud?.close();
  await localMongo.stop();
  await cloudMongo.stop();
}
