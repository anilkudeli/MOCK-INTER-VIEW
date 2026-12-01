import mongoose from 'mongoose';
import { syncOutboxPlugin } from './plugins/syncOutbox.plugin.js';

const resumeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  originalFileName: { type: String, required: true, maxlength: 255 },
  storedFileName: { type: String, required: true, maxlength: 255 },
  mimeType: { type: String, required: true, maxlength: 100 },
  size: { type: Number, required: true, min: 1 },
  checksum: { type: String, required: true },
  storagePath: { type: String, required: true, select: false },
  extractedText: { type: String, default: '' },
  parsed: {
    skills: [{ type: String }],
    education: { type: mongoose.Schema.Types.Mixed, default: [] },
    experience: { type: mongoose.Schema.Types.Mixed, default: [] },
    projects: { type: mongoose.Schema.Types.Mixed, default: [] },
    contactInfo: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  parsingStatus: { type: String, enum: ['pending', 'completed', 'no_extractable_text', 'failed'], default: 'pending', index: true },
  parsingConfidence: { type: String, enum: ['low', 'medium', 'high', 'unknown'], default: 'unknown' },
  parsingNote: { type: String, default: 'Extracted fields may be inaccurate.' },
  version: { type: Number, default: 1, min: 1 },
  isPrimary: { type: Boolean, default: false, index: true },
  deletedAt: { type: Date, default: null, index: true }
}, { timestamps: true });

resumeSchema.index({ userId: 1, isPrimary: 1 });
resumeSchema.index({ userId: 1, createdAt: -1 });
resumeSchema.plugin(syncOutboxPlugin, { entityType: 'resume' });

export function createResumeModel(connection) {
  if (connection.models.Resume) return connection.models.Resume;
  return connection.model('Resume', resumeSchema);
}
