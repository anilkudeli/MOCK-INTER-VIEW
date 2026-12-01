import mongoose from 'mongoose';

const skillSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  normalizedName: { type: String, required: true, trim: true, lowercase: true, maxlength: 100 },
  category: { type: String, required: true, trim: true, maxlength: 100 },
  aliases: [{ type: String, trim: true, maxlength: 100 }],
  isVerified: { type: Boolean, default: false }
}, { timestamps: true });

skillSchema.index({ normalizedName: 1 }, { unique: true });
skillSchema.index({ category: 1, name: 1 });

export function createSkillModel(connection) {
  if (connection.models.Skill) return connection.models.Skill;
  return connection.model('Skill', skillSchema);
}
