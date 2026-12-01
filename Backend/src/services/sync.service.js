import crypto from 'node:crypto';
import { z } from 'zod';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/appError.js';
import { sanitizeSyncPayload } from '../utils/syncPayload.js';

const entityTypes = ['session', 'question', 'answer', 'evaluation', 'report', 'resume', 'profile'];
const operationSchema = z.object({
  operationId: z.string().uuid(),
  deviceId: z.string().min(1).max(128),
  entityType: z.enum(entityTypes),
  entityId: z.string().min(1).max(128),
  operationType: z.enum(['create', 'update', 'delete']),
  payload: z.record(z.string(), z.unknown()).default({}),
  baseVersion: z.number().int().min(0)
}).strict();

export class SyncService {
  constructor({ Operation, Document, Conflict, Device, logger, env, modeManager = null, RemoteOperation = Operation, RemoteDocument = Document, syncModels = [] }) {
    Object.assign(this, { Operation, Document, Conflict, Device, logger, env, modeManager, RemoteOperation, RemoteDocument, syncModels });
  }

  async registerDevice(userId, input) {
    return this.Device.findOneAndUpdate(
      { userId: String(userId), deviceId: input.deviceId },
      { $set: { name: input.name || '', lastSeenAt: new Date(), revokedAt: null } },
      { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
    ).lean();
  }

  async queue(userId, input) {
    const parsed = operationSchema.parse(input);
    const device = await this.Device.findOne({ userId: String(userId), deviceId: parsed.deviceId, revokedAt: null }).lean();
    if (!device) throw new ConflictError('Device must be registered before it can synchronize');
    let payload;
    try { payload = sanitizeSyncPayload(parsed.payload, parsed.entityType, { strict: true }); } catch (error) { throw new BadRequestError(error.message); }
    const filter = { operationId: parsed.operationId };
    const operation = {
      ...parsed,
      payload,
      userId: String(userId),
      status: 'pending',
      nextRetryAt: new Date()
    };
    try {
      const saved = await this.Operation.findOneAndUpdate(filter, { $setOnInsert: operation }, {
        upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true
      }).lean();
      if (saved.userId !== String(userId)) throw new ConflictError('Operation id is already owned by another user');
      if (saved.entityId !== parsed.entityId || saved.entityType !== parsed.entityType || saved.operationType !== parsed.operationType
        || JSON.stringify(saved.payload) !== JSON.stringify(payload) || saved.baseVersion !== parsed.baseVersion) {
        throw new ConflictError('Operation id was replayed with a different payload');
      }
      return saved;
    } catch (error) {
      if (error.code === 11000) {
        const existing = await this.Operation.findOne(filter).lean();
        if (existing?.userId !== String(userId)) throw new ConflictError('Operation id is already owned by another user');
        if (existing) return existing;
      }
      throw error;
    }
  }

  async push(userId, operations) {
    if (!Array.isArray(operations) || operations.length > this.env.SYNC_PUSH_BATCH_SIZE) throw new BadRequestError('Sync batch exceeds the configured limit');
    const results = [];
    const dependencyOrder = { session: 0, profile: 0, resume: 0, question: 1, answer: 2, evaluation: 3, report: 4 };
    const ordered = operations.map((input, index) => ({ input, index }))
      .sort((left, right) => dependencyOrder[left.input.entityType] - dependencyOrder[right.input.entityType] || left.index - right.index)
      .map(({ input }) => input);
    for (const input of ordered) {
      const operation = await this.queue(userId, input);
      if (operation.status === 'synced') {
        results.push({ operationId: operation.operationId, status: 'synced', replayed: true });
        continue;
      }
      if (this.modeManager?.mode() === 'offline') {
        results.push({ operationId: operation.operationId, status: 'pending', queued: true });
        continue;
      }
      const result = await this.apply(operation);
      results.push(result);
    }
    return { results, accepted: results.length, synced: results.filter((result) => result.status === 'synced').length };
  }

  async apply(operation) {
    const key = { userId: operation.userId, entityType: operation.entityType, entityId: operation.entityId };
    const receipt = await this.RemoteOperation.findOne({ operationId: operation.operationId }).lean();
    if (receipt?.status === 'synced') {
      await this.Operation.updateOne({ operationId: operation.operationId }, { $set: { status: 'synced', syncedAt: new Date(), updatedAt: new Date() } });
      return { operationId: operation.operationId, status: 'synced', replayed: true };
    }
    const current = await this.RemoteDocument.findOne(key).lean();
    if (current && current.version === operation.baseVersion + 1
      && (operation.operationType === 'delete' ? Boolean(current.deletedAt) : JSON.stringify(current.payload) === JSON.stringify(operation.payload))) {
      await this.Operation.updateOne({ operationId: operation.operationId }, { $set: { status: 'synced', syncedAt: new Date(), updatedAt: new Date() } });
      return { operationId: operation.operationId, status: 'synced', replayed: true };
    }
    if (operation.operationType === 'create' && current) {
      if (current.version === 1 && JSON.stringify(current.payload) === JSON.stringify(operation.payload)) {
        await this.Operation.updateOne({ operationId: operation.operationId }, { $set: { status: 'synced', syncedAt: new Date(), updatedAt: new Date() } });
        return { operationId: operation.operationId, status: 'synced', replayed: true };
      }
      return this.recordConflict(operation, current);
    }
    if (operation.operationType !== 'create' && (!current || current.version !== operation.baseVersion)) {
      if (operation.entityType === 'answer' && current) {
        return this.recordConflict(operation, current, 'Append-only answer already exists with different contents');
      }
      return this.recordConflict(operation, current);
    }

    const now = new Date();
    await this.RemoteDocument.findOneAndUpdate(key, {
      $set: {
        payload: operation.operationType === 'delete' ? current?.payload || {} : operation.payload,
        version: operation.baseVersion + 1,
        deletedAt: operation.operationType === 'delete' ? now : null,
        updatedAt: now
      },
      $setOnInsert: key
    }, { upsert: true, runValidators: true, setDefaultsOnInsert: true });
    await this.RemoteOperation.findOneAndUpdate({ operationId: operation.operationId }, {
      $set: { status: 'synced', syncedAt: now, updatedAt: now },
      $setOnInsert: {
        operationId: operation.operationId,
        userId: String(operation.userId),
        deviceId: operation.deviceId,
        entityType: operation.entityType,
        entityId: operation.entityId,
        operationType: operation.operationType,
        payload: operation.payload,
        baseVersion: operation.baseVersion,
        attemptCount: operation.attemptCount,
        nextRetryAt: operation.nextRetryAt,
        createdAt: operation.createdAt
      }
    }, { upsert: true, runValidators: true, setDefaultsOnInsert: true });
    await this.Operation.updateOne({ operationId: operation.operationId }, { $set: { status: 'synced', syncedAt: now, updatedAt: now, lastError: null } });
    return { operationId: operation.operationId, status: 'synced', version: operation.baseVersion + 1 };
  }

  async recordConflict(operation, current, reason = 'Base version does not match the current record') {
    const conflictId = crypto.randomUUID();
    await this.Conflict.updateOne({ operationId: operation.operationId }, {
      $setOnInsert: {
        conflictId,
        operationId: operation.operationId,
        userId: operation.userId,
        deviceId: operation.deviceId,
        entityType: operation.entityType,
        entityId: operation.entityId,
        baseVersion: operation.baseVersion,
        localPayload: operation.payload,
        remotePayload: current?.payload || {},
        status: 'open'
      }
    }, { upsert: true });
    await this.Operation.updateOne({ operationId: operation.operationId }, { $set: { status: 'conflict', lastError: reason, updatedAt: new Date() } });
    return { operationId: operation.operationId, status: 'conflict', conflictId };
  }

  async pull(userId, since) {
    let cursor = { updatedAt: new Date(0), id: null };
    if (since) {
      try {
        const decoded = JSON.parse(Buffer.from(since, 'base64url').toString('utf8'));
        if (decoded.updatedAt && typeof decoded.updatedAt === 'string') cursor = { updatedAt: new Date(decoded.updatedAt), id: decoded.id || null };
        else cursor = { updatedAt: new Date(since), id: null };
      } catch {
        cursor = { updatedAt: new Date(since), id: null };
      }
    }
    if (Number.isNaN(cursor.updatedAt.getTime())) throw new BadRequestError('Invalid since cursor');
    const filter = {
      userId: String(userId),
      $or: [
        { updatedAt: { $gt: cursor.updatedAt } },
        ...(cursor.id ? [{ updatedAt: cursor.updatedAt, _id: { $gt: cursor.id } }] : [])
      ]
    };
    const records = await this.RemoteDocument.find(filter)
      .sort({ updatedAt: 1, _id: 1 }).limit(this.env.SYNC_PULL_BATCH_SIZE).lean();
    const last = records.at(-1);
    const nextCursor = last
      ? Buffer.from(JSON.stringify({ updatedAt: last.updatedAt.toISOString(), id: String(last._id) })).toString('base64url')
      : Buffer.from(JSON.stringify({ updatedAt: cursor.updatedAt.toISOString(), id: cursor.id })).toString('base64url');
    return { records, cursor: nextCursor, hasMore: records.length === this.env.SYNC_PULL_BATCH_SIZE };
  }

  async status(userId) {
    const byStatus = await this.Operation.aggregate([
      { $match: { userId: String(userId) } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    return { counts: Object.fromEntries(byStatus.map((row) => [row._id, row.count])) };
  }

  conflicts(userId) {
    return this.Conflict.find({ userId: String(userId), status: 'open' }).sort({ createdAt: -1 }).lean();
  }

  async resolveConflict(userId, conflictId, resolution, mergedPayload) {
    const conflict = await this.Conflict.findOne({ conflictId, userId: String(userId), status: 'open' });
    if (!conflict) throw new NotFoundError('Open sync conflict not found');
    if (!['keep_local', 'keep_remote', 'merge'].includes(resolution)) throw new BadRequestError('Unsupported conflict resolution');
    const current = await this.RemoteDocument.findOne({ userId: String(userId), entityType: conflict.entityType, entityId: conflict.entityId });
    if (!current) throw new ConflictError('The conflicted record no longer exists');
    if (resolution !== 'keep_remote') {
      try { current.payload = resolution === 'merge' ? sanitizeSyncPayload(mergedPayload, conflict.entityType, { strict: true }) : conflict.localPayload; } catch (error) { throw new BadRequestError(error.message); }
      current.version += 1;
      current.updatedAt = new Date();
      await current.save();
    }
    conflict.status = 'resolved';
    conflict.resolution = resolution;
    conflict.resolvedAt = new Date();
    await conflict.save();
    await this.Operation.updateOne({ operationId: conflict.operationId }, { $set: { status: 'synced', syncedAt: new Date(), updatedAt: new Date() } });
    return conflict.toObject();
  }

  async retry(userId) {
    const result = await this.Operation.updateMany(
      { userId: String(userId), status: { $in: ['failed', 'dead_letter'] } },
      { $set: { status: 'pending', attemptCount: 0, lastError: null, nextRetryAt: new Date(), updatedAt: new Date() } }
    );
    return { retried: result.modifiedCount };
  }

  async runPending(userId = null) {
    if (this.modeManager?.mode() === 'offline') return { processed: 0, paused: true, reason: 'Cloud is unreachable or offline mode is selected' };
    const entityOrder = { session: 0, profile: 0, resume: 0, question: 1, answer: 2, evaluation: 3, report: 4 };
    const filter = { status: { $in: ['pending', 'failed'] }, nextRetryAt: { $lte: new Date() } };
    if (userId) filter.userId = String(userId);
    const operations = await this.Operation.find(filter).sort({ createdAt: 1 }).limit(this.env.SYNC_PUSH_BATCH_SIZE).lean();
    operations.sort((left, right) => entityOrder[left.entityType] - entityOrder[right.entityType] || left.createdAt - right.createdAt);
    const results = [];
    for (const operation of operations) {
      try {
        await this.Operation.updateOne({ operationId: operation.operationId, status: 'pending' }, { $set: { status: 'in_progress', updatedAt: new Date() } });
        results.push(await this.apply(operation));
      } catch (error) {
        const attemptCount = operation.attemptCount + 1;
        const deadLetter = attemptCount >= this.env.SYNC_MAX_ATTEMPTS;
        const backoff = Math.min(this.env.SYNC_RETRY_BASE_MS * (2 ** (attemptCount - 1)), this.env.SYNC_RETRY_MAX_MS);
        const jitter = Math.floor(Math.random() * Math.max(1, Math.floor(backoff * 0.2)));
        await this.Operation.updateOne({ operationId: operation.operationId }, { $set: {
          status: deadLetter ? 'dead_letter' : 'failed',
          attemptCount,
          nextRetryAt: new Date(Date.now() + backoff + jitter),
          lastError: String(error.message).slice(0, 1000),
          updatedAt: new Date()
        } });
        this.logger.error({ operationId: operation.operationId, attemptCount, deadLetter, err: error }, 'Sync operation failed');
        results.push({ operationId: operation.operationId, status: deadLetter ? 'dead_letter' : 'failed' });
      }
    }
    return { processed: results.length, results };
  }

  async materializeOutbox() {
    let materialized = 0;
    for (const { model } of this.syncModels) {
      const documents = await model.find({ 'syncOutbox.0': { $exists: true } })
        .select('+syncOutbox').limit(this.env.SYNC_PUSH_BATCH_SIZE).lean();
      for (const document of documents) {
        for (const event of document.syncOutbox || []) {
          await this.Device.findOneAndUpdate(
            { userId: event.userId, deviceId: event.deviceId },
            { $setOnInsert: { name: 'This device', lastSeenAt: new Date(), revokedAt: null } },
            { upsert: true, setDefaultsOnInsert: true }
          );
          await this.Operation.findOneAndUpdate(
            { operationId: event.operationId },
            { $setOnInsert: { ...event, status: 'pending', attemptCount: 0, nextRetryAt: new Date(), updatedAt: new Date() } },
            { upsert: true, setDefaultsOnInsert: true }
          );
          await model.updateOne(
            { _id: document._id, 'syncOutbox.operationId': event.operationId },
            { $pull: { syncOutbox: { operationId: event.operationId } } }
          );
          materialized += 1;
        }
      }
    }
    return materialized;
  }

  async recover() {
    const result = await this.Operation.updateMany(
      { status: 'in_progress' },
      { $set: { status: 'pending', nextRetryAt: new Date(), updatedAt: new Date() } }
    );
    return result.modifiedCount;
  }
}
