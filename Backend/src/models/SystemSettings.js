import mongoose from 'mongoose';

const systemSettingsSchema = new mongoose.Schema({
  key: { type: String, required: true, trim: true, lowercase: true },
  value: { type: mongoose.Schema.Types.Mixed, required: true },
  valueSchema: { type: Object, default: null },
  isSecret: { type: Boolean, default: false },
  updatedBy: { type: String, default: null }
}, { timestamps: true, versionKey: 'version' });

systemSettingsSchema.index({ key: 1 }, { unique: true });

export function createSystemSettingsModel(connection) {
  if (connection.models.SystemSettings) return connection.models.SystemSettings;
  return connection.model('SystemSettings', systemSettingsSchema);
}
