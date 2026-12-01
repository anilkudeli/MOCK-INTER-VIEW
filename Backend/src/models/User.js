import mongoose from 'mongoose';
import { syncOutboxPlugin } from './plugins/syncOutbox.plugin.js';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
  isEmailVerified: { type: Boolean, default: false },
  status: { type: String, enum: ['active', 'suspended', 'deleted'], default: 'active', index: true },
  failedLoginAttempts: { type: Number, default: 0, min: 0 },
  lockoutUntil: { type: Date, default: null },
  lastLoginAt: { type: Date, default: null },
  authTokenVersion: { type: Number, default: 0, min: 0, select: false },
  emailVerificationTokenHash: { type: String, select: false, default: null },
  emailVerificationExpiresAt: { type: Date, select: false, default: null },
  passwordResetTokenHash: { type: String, select: false, default: null },
  passwordResetExpiresAt: { type: Date, select: false, default: null },
  localId: { type: String, default: null, index: true },
  cloudUserId: { type: String, default: null },
  accountOrigin: { type: String, enum: ['cloud', 'local'], default: 'cloud' },
  syncVersion: { type: Number, default: 1, min: 1 },
  activeInterviewSessionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'InterviewSession' }],
  updatedAtSync: { type: Date, default: Date.now },
  profile: {
    headline: { type: String, trim: true, maxlength: 150, default: '' },
    bio: { type: String, trim: true, maxlength: 1000, default: '' },
    phone: { type: String, trim: true, maxlength: 30, default: '' },
    location: { type: String, trim: true, maxlength: 150, default: '' },
    avatar: {
      storagePath: { type: String, default: null, select: false },
      mimeType: { type: String, default: null },
      size: { type: Number, default: null },
      originalFileName: { type: String, default: null }
    }
  },
  skills: [{
    skillId: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill', required: true },
    proficiencyLevel: { type: String, enum: ['beginner', 'intermediate', 'advanced', 'expert'], required: true },
    yearsOfExperience: { type: Number, min: 0, max: 50, default: 0 },
    updatedAt: { type: Date, default: Date.now },
    version: { type: Number, default: 1, min: 1 }
  }],
  education: [{
    institution: { type: String, required: true, trim: true, maxlength: 200 },
    degree: { type: String, required: true, trim: true, maxlength: 150 },
    field: { type: String, required: true, trim: true, maxlength: 150 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, default: null },
    grade: { type: String, trim: true, maxlength: 50, default: '' },
    updatedAt: { type: Date, default: Date.now },
    version: { type: Number, default: 1, min: 1 }
  }],
  workExperience: [{
    company: { type: String, required: true, trim: true, maxlength: 200 },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, default: null },
    description: { type: String, trim: true, maxlength: 3000, default: '' },
    technologies: [{ type: String, trim: true, maxlength: 100 }],
    updatedAt: { type: Date, default: Date.now },
    version: { type: Number, default: 1, min: 1 }
  }],
  careerPreferences: {
    targetRoleSlugs: [{ type: String, trim: true, lowercase: true }],
    experienceLevel: { type: String, enum: ['Fresher', 'Entry Level', 'Intermediate', 'Experienced'], default: 'Fresher' },
    preferredInterviewCategories: [{ type: String, trim: true, maxlength: 100 }],
    dailyPracticeGoal: { type: Number, min: 1, max: 24, default: 1 },
    updatedAt: { type: Date, default: Date.now },
    version: { type: Number, default: 1, min: 1 }
  }
}, { timestamps: true });

userSchema.index({ status: 1, role: 1 });
userSchema.index({ cloudUserId: 1 }, { unique: true, partialFilterExpression: { cloudUserId: { $type: 'string' } } });
userSchema.plugin(syncOutboxPlugin, { entityType: 'profile' });

export function createUserModel(connection) {
  if (connection.models.User) return connection.models.User;
  return connection.model('User', userSchema);
}
