import mongoose from 'mongoose';

const operationSchema = new mongoose.Schema({
  operationId: { type: String, required: true, unique: true, immutable: true },
  userId: { type: String, required: true, index: true },
  deviceId: { type: String, required: true, index: true },
  entityType: { type: String, required: true, enum: ['session', 'question', 'answer', 'evaluation', 'report', 'resume', 'profile'] },
  entityId: { type: String, required: true },
  operationType: { type: String, required: true, enum: ['create', 'update', 'delete'] },
  payload: { type: mongoose.Schema.Types.Mixed, default: {} },
  baseVersion: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['pending', 'in_progress', 'synced', 'failed', 'conflict', 'dead_letter'], default: 'pending', index: true },
  attemptCount: { type: Number, default: 0, min: 0 },
  nextRetryAt: { type: Date, default: Date.now, index: true },
  lastError: { type: String, default: null, maxlength: 1000 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  syncedAt: { type: Date, default: null }
}, { versionKey: false });

operationSchema.index({ status: 1, nextRetryAt: 1, createdAt: 1 });
operationSchema.index({ userId: 1, deviceId: 1, createdAt: 1 });

export function createOfflineSyncOperationModel(connection) {
  if (connection.models.OfflineSyncOperation) return connection.models.OfflineSyncOperation;
  return connection.model('OfflineSyncOperation', operationSchema);
}

const syncDocumentSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  entityType: { type: String, required: true, enum: ['session', 'question', 'answer', 'evaluation', 'report', 'resume', 'profile'] },
  entityId: { type: String, required: true },
  version: { type: Number, required: true, min: 1 },
  payload: { type: mongoose.Schema.Types.Mixed, default: {} },
  deletedAt: { type: Date, default: null },
  updatedAt: { type: Date, default: Date.now }
}, { versionKey: false });

syncDocumentSchema.index({ userId: 1, entityType: 1, entityId: 1 }, { unique: true });
syncDocumentSchema.index({ userId: 1, updatedAt: 1 });

export function createSyncDocumentModel(connection) {
  if (connection.models.SyncDocument) return connection.models.SyncDocument;
  return connection.model('SyncDocument', syncDocumentSchema);
}

const syncConflictSchema = new mongoose.Schema({
  conflictId: { type: String, required: true, unique: true },
  operationId: { type: String, required: true, index: true },
  userId: { type: String, required: true, index: true },
  deviceId: { type: String, required: true },
  entityType: { type: String, required: true },
  entityId: { type: String, required: true },
  baseVersion: { type: Number, required: true },
  localPayload: { type: mongoose.Schema.Types.Mixed, default: {} },
  remotePayload: { type: mongoose.Schema.Types.Mixed, default: {} },
  status: { type: String, enum: ['open', 'resolved'], default: 'open', index: true },
  resolution: { type: String, enum: ['keep_local', 'keep_remote', 'merge'], default: null },
  createdAt: { type: Date, default: Date.now },
  resolvedAt: { type: Date, default: null }
}, { versionKey: false });

syncConflictSchema.index({ userId: 1, status: 1, createdAt: -1 });

export function createSyncConflictModel(connection) {
  if (connection.models.SyncConflict) return connection.models.SyncConflict;
  return connection.model('SyncConflict', syncConflictSchema);
}

const syncDeviceSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  deviceId: { type: String, required: true },
  name: { type: String, default: '', maxlength: 100 },
  lastSeenAt: { type: Date, default: Date.now },
  pullCursor: { type: Date, default: new Date(0) },
  revokedAt: { type: Date, default: null }
}, { timestamps: true });

syncDeviceSchema.index({ userId: 1, deviceId: 1 }, { unique: true });

export function createSyncDeviceModel(connection) {
  if (connection.models.SyncDevice) return connection.models.SyncDevice;
  return connection.model('SyncDevice', syncDeviceSchema);
}
