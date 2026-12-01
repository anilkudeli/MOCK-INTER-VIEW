import mongoose from 'mongoose';
import { syncOutboxPlugin } from './plugins/syncOutbox.plugin.js';

const interviewQuestionSchema = new mongoose.Schema({
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewSession', required: true, index: true },
  order: { type: Number, required: true, min: 0 },
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  category: { type: String, required: true, trim: true, maxlength: 100 },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
  type: { type: String, enum: ['main', 'follow_up', 'resume', 'project', 'hr'], default: 'main' },
  parentQuestionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewQuestion', default: null },
  presentedAt: { type: Date, default: null },
  expectedKeywords: [{ type: String, trim: true, maxlength: 100 }],
  generatedBy: {
    provider: { type: String, required: true },
    model: { type: String, required: true },
    promptVersion: { type: String, required: true }
  }
}, { timestamps: true });

interviewQuestionSchema.index({ sessionId: 1, order: 1 }, { unique: true });
interviewQuestionSchema.plugin(syncOutboxPlugin, { entityType: 'question' });

export function createInterviewQuestionModel(connection) {
  if (connection.models.InterviewQuestion) return connection.models.InterviewQuestion;
  return connection.model('InterviewQuestion', interviewQuestionSchema);
}
