import mongoose from 'mongoose';
import { syncOutboxPlugin } from './plugins/syncOutbox.plugin.js';

const interviewAnswerSchema = new mongoose.Schema({
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewSession', required: true, index: true },
  questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewQuestion', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  answerText: { type: String, required: true, trim: true, maxlength: 20000 },
  audioRef: { type: mongoose.Schema.Types.ObjectId, default: null },
  transcript: { type: String, default: null, maxlength: 20000 },
  submittedAt: { type: Date, required: true, default: Date.now },
  timeTakenSeconds: { type: Number, min: 0, default: 0 },
  attemptNumber: { type: Number, min: 1, default: 1 },
  operationId: { type: String, required: true, maxlength: 128 },
  version: { type: Number, min: 1, default: 1 },
  syncVersion: { type: Number, min: 1, default: 1 },
  deletedAt: { type: Date, default: null }
}, { timestamps: true });

interviewAnswerSchema.index({ userId: 1, sessionId: 1, operationId: 1 }, { unique: true });
interviewAnswerSchema.index({ sessionId: 1, questionId: 1, attemptNumber: 1 }, { unique: true, partialFilterExpression: { deletedAt: null } });
interviewAnswerSchema.index({ userId: 1, sessionId: 1, submittedAt: -1 });
interviewAnswerSchema.plugin(syncOutboxPlugin, { entityType: 'answer' });

export function createInterviewAnswerModel(connection) {
  if (connection.models.InterviewAnswer) return connection.models.InterviewAnswer;
  return connection.model('InterviewAnswer', interviewAnswerSchema);
}
