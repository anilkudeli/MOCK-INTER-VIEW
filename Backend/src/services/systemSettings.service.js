import { z } from 'zod';
import { BadRequestError, NotFoundError } from '../utils/appError.js';

export class SystemSettingsService {
  constructor(repository) { this.repository = repository; }

  async list() {
    const settings = await this.repository.list();
    return settings.map(({ isSecret, ...setting }) => isSecret ? { ...setting, value: '[REDACTED]' } : setting);
  }
  async get(key) {
    const setting = await this.repository.findByKey(key);
    if (!setting) throw new NotFoundError('System setting not found');
    if (setting.isSecret) return { ...setting, value: '[REDACTED]' };
    return setting;
  }
  async set(key, value, options = {}) {
    const keySchema = z.string().trim().min(1).max(100).regex(/^[a-z0-9_.-]+$/);
    const keyResult = keySchema.safeParse(key);
    if (!keyResult.success) throw new BadRequestError('Invalid setting key', keyResult.error.issues);
    return this.repository.upsert(keyResult.data, value, options);
  }
  async remove(key) {
    const removed = await this.repository.remove(key);
    if (!removed) throw new NotFoundError('System setting not found');
    return removed;
  }
}
