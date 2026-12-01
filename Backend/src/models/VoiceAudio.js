import mongoose from 'mongoose';

const voiceAudioSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewSession', default: null, index: true },
  questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewQuestion', default: null, index: true },
  kind: { type: String, enum: ['answer', 'tts'], required: true, index: true },
  storagePath: { type: String, required: true, maxlength: 2048 },
  mimeType: { type: String, required: true, maxlength: 100 },
  size: { type: Number, required: true, min: 0 },
  duration: { type: Number, min: 0, default: 0 },
  checksum: { type: String, required: true, maxlength: 64 },
  textHash: { type: String, default: null, index: true },
  originalName: { type: String, default: null, maxlength: 255 },
  transcriptionStatus: { type: String, enum: ['queued', 'processing', 'completed', 'failed', 'corrected'], default: 'queued', index: true },
  deletedAt: { type: Date, default: null, index: true }
}, { timestamps: true });

voiceAudioSchema.index({ userId: 1, kind: 1, deletedAt: 1, createdAt: -1 });
voiceAudioSchema.index({ sessionId: 1, questionId: 1, kind: 1, deletedAt: 1 });
voiceAudioSchema.index({ kind: 1, questionId: 1, textHash: 1 });

export function createVoiceAudioModel(connection) {
  if (connection.models.VoiceAudio) return connection.models.VoiceAudio;
  return connection.model('VoiceAudio', voiceAudioSchema);
}
