import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { syncEntityFields, syncableSnapshot } from '../../utils/syncPayload.js';

function isInternalUpdate(update) {
  const keys = Object.keys(update || {});
  return keys.length > 0 && keys.every((key) => ['$push', '$pull', '$set', '$inc'].includes(key)
    && Object.keys(update[key] || {}).every((path) => path.startsWith('syncOutbox') || path === 'syncVersion' || path === 'updatedAtSync'));
}

function ownerId(document, entityType) {
  if (entityType === 'profile') return String(document._id);
  return document.userId ? String(document.userId) : null;
}

async function resolveOwner(document, entityType, connection = document.constructor?.db) {
  const direct = ownerId(document, entityType);
  if (direct || entityType !== 'question' || !document.sessionId) return direct;
  const Session = connection?.models?.InterviewSession;
  if (!Session) return null;
  const session = await Session.findById(document.sessionId).select('userId').lean();
  return session?.userId ? String(session.userId) : null;
}

function createEnvelope(entityType, document, owner, operationType, baseVersion, payload) {
  return {
    operationId: crypto.randomUUID(),
    userId: owner,
    deviceId: document.deviceId || 'server-local',
    entityType,
    entityId: document.clientId || String(document._id),
    operationType,
    payload,
    baseVersion,
    createdAt: new Date()
  };
}

export function syncOutboxPlugin(schema, { entityType }) {
  const syncFields = {
    clientId: { type: String, default: null },
    syncVersion: { type: Number, default: 1, min: 1 },
    updatedAtSync: { type: Date, default: Date.now },
    syncOutbox: {
      type: [new mongoose.Schema({
        operationId: { type: String, required: true },
        userId: { type: String, required: true },
        deviceId: { type: String, required: true },
        entityType: { type: String, required: true },
        entityId: { type: String, required: true },
        operationType: { type: String, required: true, enum: ['create', 'update', 'delete'] },
        payload: { type: mongoose.Schema.Types.Mixed, default: {} },
        baseVersion: { type: Number, required: true },
        createdAt: { type: Date, required: true }
      }, { _id: false })],
      default: [],
      select: false
    }
  };
  for (const [name, definition] of Object.entries(syncFields)) {
    if (!schema.path(name)) schema.add({ [name]: definition });
  }
  schema.index({ clientId: 1 }, { unique: true, partialFilterExpression: { clientId: { $type: 'string' } } });
  const toJSON = schema.get('toJSON') || {};
  const previousTransform = toJSON.transform;
  schema.set('toJSON', {
    ...toJSON,
    transform(document, result, options) {
      delete result.syncOutbox;
      return previousTransform ? previousTransform(document, result, options) : result;
    }
  });

  schema.pre('save', async function enqueueSave() {
    const changed = this.isNew || this.modifiedPaths().some((path) => [...(syncEntityFields[entityType] || [])].some((field) => path === field || path.startsWith(`${field}.`)));
    if (!changed) return;
    if (!this.clientId) this.clientId = crypto.randomUUID();
    const owner = await resolveOwner(this, entityType);
    if (!owner) return;
    const baseVersion = this.isNew ? 0 : Math.max(1, this.syncVersion || 1);
    this.syncVersion = baseVersion + 1;
    this.updatedAtSync = new Date();
    const operationType = this.isNew ? 'create' : this.deletedAt ? 'delete' : 'update';
    this.syncOutbox.push(createEnvelope(entityType, this, owner, operationType, baseVersion, syncableSnapshot(this, entityType)));
  });

  for (const hook of ['findOneAndUpdate', 'updateOne']) {
    schema.pre(hook, async function enqueueQueryUpdate() {
      const update = this.getUpdate() || {};
      if (isInternalUpdate(update)) return;
      const filter = this.getFilter();
      const current = await this.model.findOne(filter).lean();
      if (!current) return;
      const owner = await resolveOwner(current, entityType, this.model.db);
      if (!owner) return;
      const patch = update.$set || update;
      const touched = Object.keys(patch).some((key) => syncEntityFields[entityType]?.has(key.split('.')[0]));
      if (!touched) return;
      const payload = { ...syncableSnapshot(current, entityType) };
      for (const [key, value] of Object.entries(patch)) {
        const [root, ...nested] = key.split('.');
        if (!syncEntityFields[entityType]?.has(root)) continue;
        if (!nested.length) payload[root] = value;
        else {
          payload[root] = { ...(payload[root] || {}) };
          let cursor = payload[root];
          for (const part of nested.slice(0, -1)) {
            cursor[part] = { ...(cursor[part] || {}) };
            cursor = cursor[part];
          }
          cursor[nested.at(-1)] = value;
        }
      }
      const deleted = Object.entries(patch).some(([key, value]) => key.endsWith('deletedAt') && value !== null);
      const baseVersion = Math.max(1, current.syncVersion || 1);
      update.$set = { ...(update.$set || {}), updatedAtSync: new Date() };
      update.$inc = { ...(update.$inc || {}), syncVersion: 1 };
      update.$push = {
        ...(update.$push || {}),
        syncOutbox: createEnvelope(entityType, current, owner, deleted ? 'delete' : 'update', baseVersion, payload)
      };
      this.setUpdate(update);
      this.setQuery({ ...filter, syncVersion: current.syncVersion || 1 });
    });
  }
}
