import mongoose from 'mongoose';
import { syncOutboxPlugin } from './plugins/syncOutbox.plugin.js';

const interviewReportSchema = new mongoose.Schema({
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewSession', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  jobRoleId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  attemptNumber: { type: Number, required: true, min: 1, default: 1 },
  snapshot: {
    overallScore: { type: Number, default: null, min: 0, max: 100 },
    perCategory: { type: mongoose.Schema.Types.Mixed, default: {} },
    perCriterion: { type: mongoose.Schema.Types.Mixed, default: {} },
    questionScores: [{ questionId: mongoose.Schema.Types.ObjectId, score: { type: Number, min: 0, max: 100 }, answerId: mongoose.Schema.Types.ObjectId }]
  },
  strengths: [{ type: String }],
  weaknesses: [{ type: String }],
  recommendations: [{ type: String }],
  comparison: {
    previousReportId: { type: mongoose.Schema.Types.ObjectId, default: null },
    scoreDelta: { type: Number, default: null },
    improvedAreas: [{ type: String }],
    declinedAreas: [{ type: String }]
  },
  scoreType: { type: String, enum: ['ai_estimate', 'rule_based', 'none'], required: true },
  scoreTypeLabels: { type: mongoose.Schema.Types.Mixed, default: {} },
  disclaimer: { type: String, required: true },
  reportVersion: { type: Number, required: true, min: 1, default: 1 },
  generatedAt: { type: Date, required: true, default: Date.now }
}, { timestamps: true });

interviewReportSchema.index({ sessionId: 1, reportVersion: -1 }, { unique: true });
interviewReportSchema.index({ userId: 1, jobRoleId: 1, attemptNumber: 1 });
interviewReportSchema.index({ userId: 1, generatedAt: -1 });
interviewReportSchema.plugin(syncOutboxPlugin, { entityType: 'report' });

export function createInterviewReportModel(connection) {
  if (connection.models.InterviewReport) return connection.models.InterviewReport;
  return connection.model('InterviewReport', interviewReportSchema);
}
