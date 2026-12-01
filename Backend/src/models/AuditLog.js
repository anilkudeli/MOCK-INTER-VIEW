import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  action: { type: String, required: true, maxlength: 100, index: true },
  resource: { type: String, required: true, maxlength: 200 },
  ip: { type: String, default: null, maxlength: 100 },
  outcome: { type: String, required: true, enum: ['success', 'failure'], index: true }
}, { timestamps: { createdAt: 'timestamp', updatedAt: false } });

auditLogSchema.index({ timestamp: -1 });

auditLogSchema.set('toJSON', {
  transform: (doc, ret) => { delete ret.passwordHash; delete ret.token; delete ret.refreshToken; return ret; }
});

export function createAuditLogModel(connection) {
  if (connection.models.AuditLog) return connection.models.AuditLog;
  return connection.model('AuditLog', auditLogSchema);
}
