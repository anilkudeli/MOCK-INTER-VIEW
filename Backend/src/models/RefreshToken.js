import mongoose from 'mongoose';

const refreshTokenSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  tokenFamilyId: { type: String, required: true, index: true },
  device: { type: String, default: null, maxlength: 200 },
  ip: { type: String, default: null, maxlength: 100 },
  userAgent: { type: String, default: null, maxlength: 500 },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
  replacedByTokenHash: { type: String, default: null },
  createdByIp: { type: String, default: null, maxlength: 100 }
}, { timestamps: true });

refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
refreshTokenSchema.index({ userId: 1, revokedAt: 1 });

export function createRefreshTokenModel(connection) {
  if (connection.models.RefreshToken) return connection.models.RefreshToken;
  return connection.model('RefreshToken', refreshTokenSchema);
}
