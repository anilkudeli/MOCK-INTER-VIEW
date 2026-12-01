export class ResumeRepository {
  constructor({ Resume, Skill }) { Object.assign(this, { Resume, Skill }); }
  listSkills() { return this.Skill.find({}).lean(); }
  create(data) { return this.Resume.create(data); }
  list(userId) { return this.Resume.find({ userId, deletedAt: null }).sort({ isPrimary: -1, createdAt: -1 }).lean(); }
  findOwner(userId, id) { return this.Resume.findOne({ _id: id, userId, deletedAt: null }).select('+syncOutbox'); }
  findById(id) { return this.Resume.findById(id).select('+syncOutbox'); }
  update(id, data) { return this.Resume.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true }); }
  async clearPrimary(userId, exceptId = null) {
    const filter = { userId, deletedAt: null, isPrimary: true };
    if (exceptId) filter._id = { $ne: exceptId };
    const records = await this.Resume.find(filter).select('_id').lean();
    for (const record of records) await this.Resume.findOneAndUpdate({ _id: record._id }, { $set: { isPrimary: false } }, { runValidators: true });
    return records.length;
  }
  softDelete(id) { return this.Resume.findByIdAndUpdate(id, { $set: { deletedAt: new Date() } }, { returnDocument: 'after' }); }
}
