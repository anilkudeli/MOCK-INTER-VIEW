import mongoose from 'mongoose';
import { syncOutboxPlugin } from './plugins/syncOutbox.plugin.js';

const interviewEvaluationSchema = new mongoose.Schema({
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewSession', required: true, index: true },
  questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewQuestion', required: true, index: true },
  answerId: { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewAnswer', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  criteriaScores: {
    technicalAccuracy: { type: Number, required: true, min: 0, max: 100 },
    relevance: { type: Number, required: true, min: 0, max: 100 },
    communication: { type: Number, required: true, min: 0, max: 100 },
    problemSolving: { type: Number, required: true, min: 0, max: 100 },
    completeness: { type: Number, required: true, min: 0, max: 100 },
    clarity: { type: Number, required: true, min: 0, max: 100 },
    keywordRelevance: { type: Number, required: true, min: 0, max: 100 }
  },
  criterionSources: {
    technicalAccuracy: { type: String, enum: ['ai_estimate', 'rule_based'], default: 'rule_based' },
    relevance: { type: String, enum: ['ai_estimate', 'rule_based', 'hybrid'], default: 'rule_based' },
    communication: { type: String, enum: ['ai_estimate', 'rule_based'], default: 'rule_based' },
    problemSolving: { type: String, enum: ['ai_estimate', 'rule_based'], default: 'rule_based' },
    completeness: { type: String, enum: ['ai_estimate', 'rule_based', 'hybrid'], default: 'rule_based' },
    clarity: { type: String, enum: ['ai_estimate', 'rule_based'], default: 'rule_based' },
    keywordRelevance: { type: String, enum: ['rule_based'], default: 'rule_based' }
  },
  deterministicComponents: {
    keywordCoverage: { type: Number, min: 0, max: 100, default: 0 },
    answerLengthScore: { type: Number, min: 0, max: 100, default: 0 },
    timeTakenScore: { type: Number, min: 0, max: 100, default: 0 },
    matchedKeywords: [{ type: String }],
    missingKeywords: [{ type: String }]
  },
  questionScore: { type: Number, required: true, min: 0, max: 100 },
  feedback: { type: String, required: true, default: '' },
  strengths: [{ type: String }],
  weaknesses: [{ type: String }],
  improvements: [{ type: String }],
  modelSampleAnswer: { type: String, default: '' },
  recommendedTopics: [{ type: String }],
  evaluationMetadata: {
    provider: { type: String, required: true },
    model: { type: String, default: '' },
    promptVersion: { type: String, required: true },
    rubricVersion: { type: String, required: true },
    evaluatedAt: { type: Date, required: true, default: Date.now }
  },
  scoreType: { type: String, enum: ['ai_estimate', 'rule_based'], required: true },
  confidenceNote: { type: String, required: true },
  disclaimer: { type: String, required: true },
  evaluationVersion: { type: Number, required: true, min: 1, default: 1 },
  isCurrent: { type: Boolean, default: true, index: true },
  reEvaluationReason: { type: String, enum: ['initial', 'duplicate', 'manual', 'rubric-change', 'batch'], default: 'initial' }
}, { timestamps: true });

interviewEvaluationSchema.index({ sessionId: 1, questionId: 1, isCurrent: 1 });
interviewEvaluationSchema.index({ sessionId: 1, evaluationVersion: -1 });
interviewEvaluationSchema.index({ answerId: 1, evaluationVersion: -1 });
interviewEvaluationSchema.plugin(syncOutboxPlugin, { entityType: 'evaluation' });

export function createInterviewEvaluationModel(connection) {
  if (connection.models.InterviewEvaluation) return connection.models.InterviewEvaluation;
  return connection.model('InterviewEvaluation', interviewEvaluationSchema);
}
