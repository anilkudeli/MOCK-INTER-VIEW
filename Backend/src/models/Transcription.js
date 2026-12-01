import mongoose from 'mongoose';

const transcriptionSchema = new mongoose.Schema({
  audioId: { type: mongoose.Schema.Types.ObjectId, ref: 'VoiceAudio', required: true, unique: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewSession', required: true, index: true },
  questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewQuestion', required: true, index: true },
  text: { type: String, default: '', maxlength: 20000 },
  correctedText: { type: String, default: null, maxlength: 20000 },
  language: { type: String, default: null, maxlength: 20 },
  confidence: { type: Number, min: 0, max: 1, default: null },
  engine: { type: String, required: true, maxlength: 100 },
  provider: { type: String, required: true, maxlength: 100 },
  model: { type: String, default: null, maxlength: 200 },
  status: { type: String, enum: ['queued', 'processing', 'completed', 'failed', 'corrected'], default: 'queued', index: true },
  errorCode: { type: String, default: null, maxlength: 100 },
  retryCount: { type: Number, min: 0, default: 0 },
  startedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null }
}, { timestamps: true });

transcriptionSchema.index({ userId: 1, sessionId: 1, questionId: 1 });

export function createTranscriptionModel(connection) {
  if (connection.models.Transcription) return connection.models.Transcription;
  return connection.model('Transcription', transcriptionSchema);
}
