export class RoleRepository {
  constructor(JobRole) { this.JobRole = JobRole; }
  async list(query) {
    const filter = { isActive: true };
    if (query.search) filter.$or = [{ title: { $regex: query.search, $options: 'i' } }, { slug: { $regex: query.search, $options: 'i' } }];
    if (query.category) filter.category = query.category;
    const skip = (query.page - 1) * query.limit;
    const total = await this.JobRole.countDocuments(filter);
    const items = await this.JobRole.find(filter).sort({ title: 1 }).skip(skip).limit(query.limit).lean();
    return { items, total };
  }
  findById(id) { return this.JobRole.findById(id); }
  findBySlug(slug) { return this.JobRole.findOne({ slug }); }
  create(data) { return this.JobRole.create(data); }
  update(id, data) { return this.JobRole.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true }); }
  delete(id) { return this.JobRole.findByIdAndDelete(id); }
}
