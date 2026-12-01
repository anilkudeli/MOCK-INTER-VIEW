import mongoose from 'mongoose';

const jobRoleSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 150 },
  slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 150 },
  category: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  defaultSkills: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Skill' }],
  supportedExperienceLevels: [{ type: String, enum: ['Fresher', 'Entry Level', 'Intermediate', 'Experienced'] }],
  isCustom: { type: Boolean, default: false, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  isActive: { type: Boolean, default: true, index: true }
}, { timestamps: true });

jobRoleSchema.index({ slug: 1 }, { unique: true });
jobRoleSchema.index({ title: 'text', description: 'text' });
jobRoleSchema.index({ category: 1, isActive: 1 });

export function createJobRoleModel(connection) {
  if (connection.models.JobRole) return connection.models.JobRole;
  return connection.model('JobRole', jobRoleSchema);
}
