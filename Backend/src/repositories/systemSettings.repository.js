export class SystemSettingsRepository {
  constructor(model) { this.model = model; }

  async list() { return this.model.find({}).sort({ key: 1 }).lean(); }
  async findByKey(key) { return this.model.findOne({ key: String(key).trim().toLowerCase() }).lean(); }
  async upsert(key, value, options = {}) {
    return this.model.findOneAndUpdate(
      { key: String(key).trim().toLowerCase() },
      { $set: { value, valueSchema: options.valueSchema ?? null, isSecret: options.isSecret ?? false, updatedBy: options.updatedBy ?? null } },
      { upsert: true, returnDocument: 'after', runValidators: true }
    ).lean();
  }
  async remove(key) { return this.model.findOneAndDelete({ key: String(key).trim().toLowerCase() }).lean(); }
}
