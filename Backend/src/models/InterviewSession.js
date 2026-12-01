import mongoose from 'mongoose';
import { syncOutboxPlugin } from './plugins/syncOutbox.plugin.js';

const interviewSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  jobRoleId: { type: mongoose.Schema.Types.ObjectId, default: null },
  resumeId: { type: mongoose.Schema.Types.ObjectId, default: null },
  experienceLevel: { type: String, enum: ['Fresher', 'Entry Level', 'Intermediate', 'Experienced'], default: 'Fresher' },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
  categories: [{ type: String }],
  durationMinutes: { type: Number, min: 1, default: 30 },
  questionCount: { type: Number, min: 1, max: 20, default: 5 },
  mode: { type: String, enum: ['text', 'voice'], default: 'text' },
  status: { type: String, enum: ['created', 'in_progress', 'paused', 'completed', 'cancelled', 'expired'], default: 'created', index: true },
  startedAt: { type: Date, default: null },
  pausedAt: { type: Date, default: null },
  accumulatedElapsedSeconds: { type: Number, default: 0, min: 0 },
  completedAt: { type: Date, default: null },
  currentQuestionIndex: { type: Number, default: 0, min: 0 },
  totalQuestions: { type: Number, default: 0, min: 0 },
  questionGenerationStatus: { type: String, enum: ['not_started', 'generating', 'ready'], default: 'not_started' },
  aiProvider: { type: String, default: null },
  aiModel: { type: String, default: null },
  operationId: { type: String, default: null },
  lastActivityAt: { type: Date, default: Date.now, index: true },
  overallScore: { type: Number, default: null },
  scoreType: { type: String, enum: ['ai_estimate', 'rule_based', 'hybrid', 'none'], default: 'none' },
  evaluationStatus: {
    status: { type: String, enum: ['not_started', 'running', 'completed', 'failed'], default: 'not_started' },
    jobId: { type: String, default: null },
    evaluationVersion: { type: Number, min: 1, default: null },
    provider: { type: String, default: null },
    model: { type: String, default: null },
    rubricVersion: { type: String, default: null },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    error: { type: String, default: null }
  },
  evaluationSummary: {
    overallScore: { type: Number, default: null },
    scoreType: { type: String, enum: ['ai_estimate', 'rule_based', 'none'], default: 'none' },
    strengths: [{ type: String }],
    weaknesses: [{ type: String }],
    recommendedTopics: [{ type: String }],
    disclaimer: { type: String, default: null },
    evaluatedAt: { type: Date, default: null }
  },
  clientId: { type: String, default: null },
  version: { type: Number, default: 1, min: 1 },
  syncVersion: { type: Number, default: 1, min: 1 },
  deletedAt: { type: Date, default: null, index: true }
}, { timestamps: true });

interviewSessionSchema.index({ userId: 1, createdAt: -1 });
interviewSessionSchema.index({ userId: 1, status: 1, createdAt: -1 });
interviewSessionSchema.index({ userId: 1, operationId: 1 }, { unique: true, partialFilterExpression: { operationId: { $type: 'string' } } });
interviewSessionSchema.index({ status: 1, lastActivityAt: 1 });
interviewSessionSchema.plugin(syncOutboxPlugin, { entityType: 'session' });

export function createInterviewSessionModel(connection) {
  if (connection.models.InterviewSession) return connection.models.InterviewSession;
  return connection.model('InterviewSession', interviewSessionSchema);
}
