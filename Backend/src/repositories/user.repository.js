export class UserRepository {
  constructor({ User, Skill, InterviewSession, AuditLog, JobRole }) {
    Object.assign(this, { User, Skill, InterviewSession, AuditLog, JobRole });
  }

  findById(id) { return this.User.findOne({ _id: id, status: { $ne: 'deleted' } }).select('+syncOutbox'); }
  updateById(id, update) { return this.User.findOneAndUpdate({ _id: id, status: { $ne: 'deleted' } }, update, { returnDocument: 'after', runValidators: true }); }

  async addSubdocument(id, field, value) {
    const user = await this.findById(id);
    if (!user) return null;
    user[field].push({ ...value, updatedAt: new Date(), version: 1 });
    await user.save();
    return user[field].at(-1);
  }
  async updateSubdocument(id, field, subId, update) {
    const user = await this.findById(id);
    if (!user) return null;
    const sub = user[field].id(subId);
    if (!sub) return null;
    Object.assign(sub, update, { updatedAt: new Date(), version: (sub.version || 1) + 1 });
    await user.save();
    return sub;
  }
  async deleteSubdocument(id, field, subId) {
    const user = await this.findById(id);
    if (!user) return null;
    const sub = user[field].id(subId);
    if (!sub) return null;
    sub.deleteOne();
    await user.save();
    return sub;
  }

  findSkill(skillId) { return this.Skill.findById(skillId); }
  findActiveRoleSlugs(slugs) { return this.JobRole ? this.JobRole.find({ slug: { $in: slugs }, isActive: true }).distinct('slug') : Promise.resolve(slugs); }
  listSkills() { return this.Skill.find({}).sort({ category: 1, name: 1 }).lean(); }

  async history(userId, query) {
    const filter = { userId, deletedAt: null };
    if (query.status) filter.status = query.status;
    if (query.mode) filter.mode = query.mode;
    const total = await this.InterviewSession.countDocuments(filter);
    const sort = { [query.sort.replace(/^-/, '')]: query.sort.startsWith('-') ? -1 : 1 };
    const items = await this.InterviewSession.find(filter).sort(sort).skip(query.skip).limit(query.limit).lean();
    return { items, total };
  }

  async listUsers(query) {
    const filter = {};
    if (query.status) filter.status = query.status;
    if (query.role) filter.role = query.role;
    if (query.search) filter.$or = [{ name: { $regex: query.search, $options: 'i' } }, { email: { $regex: query.search, $options: 'i' } }];
    const total = await this.User.countDocuments(filter);
    const sort = { [query.sort.replace(/^-/, '')]: query.sort.startsWith('-') ? -1 : 1 };
    const items = await this.User.find(filter).select('-passwordHash -activeInterviewSessionIds').sort(sort).skip(query.skip).limit(query.limit).lean();
    return { items, total };
  }
  adminFindById(id) { return this.User.findById(id).select('-passwordHash -activeInterviewSessionIds'); }
  adminUpdate(id, update) { return this.User.findByIdAndUpdate(id, update, { returnDocument: 'after', runValidators: true }).select('-passwordHash -activeInterviewSessionIds'); }
  async audit(data) { return this.AuditLog.create(data); }
}
