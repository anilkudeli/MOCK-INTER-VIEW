import mongoose from 'mongoose';

const userAnalyticsSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  totals: {
    interviews: { type: Number, default: 0, min: 0 },
    completed: { type: Number, default: 0, min: 0 },
    evaluated: { type: Number, default: 0, min: 0 },
    reports: { type: Number, default: 0, min: 0 }
  },
  averageScore: { type: Number, default: null, min: 0, max: 100 },
  perSkill: { type: mongoose.Schema.Types.Mixed, default: {} },
  perCategory: { type: mongoose.Schema.Types.Mixed, default: {} },
  communicationAverage: { type: Number, default: null, min: 0, max: 100 },
  weakAreas: [{ area: { type: String }, averageScore: { type: Number, min: 0, max: 100 }, sampleCount: { type: Number, min: 0 } }],
  progressTimeline: [{ date: { type: Date }, score: { type: Number, min: 0, max: 100 }, sessionId: mongoose.Schema.Types.ObjectId }],
  lastComputedAt: { type: Date, required: true, default: Date.now },
  computationVersion: { type: Number, required: true, min: 1, default: 1 }
}, { timestamps: true });

export function createUserAnalyticsModel(connection) {
  if (connection.models.UserAnalytics) return connection.models.UserAnalytics;
  return connection.model('UserAnalytics', userAnalyticsSchema);
}
